import { describe, expect, it } from 'vitest'
import { aggregateHoldings, computePortfolioTotals } from '@/lib/portfolio/calculations'
import { buildYearReviews, getYearEndPriceRequests } from '@/lib/portfolio/year-review'
import { getCambioRates } from '@/lib/utils'
import { Currency } from '@/types/core/Currency'
import { Ticker } from '@/types/core/Ticker'
import { TickerService } from '@/types/core/TickerService'
import { TickerType } from '@/types/core/TickerType'
import { TransactionType, type TickerData, type Transaction } from '@/types/Transaction'
import type { YearEndPrice } from '@/types/YearReview'

const makeTd = (ticker: Ticker, overrides: Partial<TickerData> = {}): TickerData => ({
    ticker,
    curr_price: 0,
    last_updated_at: '2027-01-01 10:00:00',
    service: TickerService.Coinbase,
    currency: Currency.EUR,
    symbol: '€',
    type: TickerType.Crypto,
    ...overrides,
})

let nextId = 0
const makeTx = (
    ticker: Ticker,
    day: string,
    overrides: Partial<Transaction> = {}
): Transaction => ({
    id: `tx-${nextId++}`,
    ticker_id: ticker,
    type: TransactionType.Buy,
    // SAFETY: every test passes a `YYYY-MM-DD` day, or a full timestamp through `overrides`.
    buy_date: `${day} 10:00:00` as Transaction['buy_date'],
    fee: 0,
    ...overrides,
})

const price = (ticker: Ticker, year: number, value: number): YearEndPrice => ({
    ticker,
    year,
    price: value,
})

const usdRate = makeTd(Ticker.USD_EUR, { type: TickerType.Cambio, curr_price: 0.95 })
const usdcRate = makeTd(Ticker.USDC_EUR, { type: TickerType.Cambio, curr_price: 0.95 })
const usdEtf = makeTd(Ticker.VUAA, {
    currency: Currency.USD,
    type: TickerType.Etf,
    curr_price: 160,
})

const build = (
    transactions: Transaction[],
    tickerData: TickerData[],
    prices: YearEndPrice[],
    today = '2027-01-01'
) => {
    const reviews = buildYearReviews(
        transactions,
        tickerData,
        getCambioRates(tickerData),
        prices,
        today
    )

    return {
        reviews,
        review: (year: number) => {
            const found = reviews.find((item) => item.year === year)
            if (!found) throw new Error(`No review for ${year}`)
            return found
        },
    }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

describe('buildYearReviews', () => {
    it('does not count money put in as result', () => {
        const { review } = build(
            [
                makeTx(Ticker.VUAA, '2025-06-01', { quantity: 10, value: 800 }),
                makeTx(Ticker.VUAA, '2026-03-01', { quantity: 9, value: 500 }),
            ],
            [makeTd(Ticker.VUAA)],
            [price(Ticker.VUAA, 2025, 100), price(Ticker.VUAA, 2026, 100)]
        )

        expect(review(2026).investedEur).toBeCloseTo(500)
        expect(review(2026).realizedEur).toBeCloseTo(0)
        expect(review(2026).unrealizedChangeEur).toBeCloseTo(400)
        expect(review(2026).resultEur).toBeCloseTo(400)
        expect(review(2025).resultEur).toBeCloseTo(200)
    })

    it('measures the result against the start value plus the purchases', () => {
        const { review } = build(
            [
                makeTx(Ticker.VUAA, '2025-06-01', { quantity: 10, value: 800 }),
                makeTx(Ticker.VUAA, '2026-03-01', { quantity: 9, value: 500 }),
                makeTx(Ticker.BTC, '2026-03-01', { quantity: 1, value: 500 }),
                makeTx(Ticker.BTC, '2026-06-01', {
                    type: TransactionType.Sell,
                    quantity: 1,
                    value: 400,
                }),
            ],
            [makeTd(Ticker.VUAA), makeTd(Ticker.BTC)],
            [price(Ticker.VUAA, 2025, 100), price(Ticker.VUAA, 2026, 100)]
        )
        const pctOf = (year: number, ticker: Ticker) =>
            review(year).products.find((product) => product.ticker === ticker)?.resultPct

        // 200 on the 800 bought
        expect(pctOf(2025, Ticker.VUAA)).toBeCloseTo(25)
        // 400 on the 1000 it was worth plus the 500 bought
        expect(pctOf(2026, Ticker.VUAA)).toBeCloseTo((400 / 1500) * 100)
        expect(pctOf(2026, Ticker.BTC)).toBeCloseTo(-20)
        expect(review(2026).resultPct).toBeCloseTo((300 / 2000) * 100)
    })

    it('has no percentage without money at work', () => {
        const { review } = build(
            [makeTx(Ticker.SOL, '2026-04-01', { type: TransactionType.Reward, quantity: 1 })],
            [makeTd(Ticker.SOL)],
            [price(Ticker.SOL, 2026, 20)]
        )

        expect(review(2026).products[0]!.resultPct).toBeNull()
        expect(review(2026).resultPct).toBeNull()
    })

    it('splits the result of a partial sale', () => {
        const { review } = build(
            [
                makeTx(Ticker.BTC, '2025-02-01', { quantity: 2, value: 200 }),
                makeTx(Ticker.BTC, '2026-05-01', {
                    type: TransactionType.Sell,
                    quantity: 1,
                    value: 180,
                    fee: 5,
                }),
            ],
            [makeTd(Ticker.BTC)],
            [price(Ticker.BTC, 2025, 120), price(Ticker.BTC, 2026, 150)]
        )
        const year = review(2026)

        expect(year.realizedEur).toBeCloseTo(75)
        expect(year.unrealizedChangeEur).toBeCloseTo(10)
        expect(year.resultEur).toBeCloseTo(85)
        expect(year.feesEur).toBeCloseTo(5)
        expect(year.gainsEur).toBeCloseTo(75)
        expect(year.gainsCount).toBe(1)
        expect(year.lossesEur).toBe(0)
        expect(year.sales).toHaveLength(1)
        expect(year.sales[0]!.proceedsEur).toBeCloseTo(175)
        expect(year.sales[0]!.costEur).toBeCloseTo(100)
        expect(year.sales[0]!.resultEur).toBeCloseTo(75)
    })

    it('reports a losing sale and a closed position', () => {
        const { review } = build(
            [
                makeTx(Ticker.ETH, '2026-01-10', { quantity: 1, value: 100 }),
                makeTx(Ticker.ETH, '2026-02-10', {
                    type: TransactionType.Sell,
                    quantity: 1,
                    value: 60,
                }),
            ],
            [makeTd(Ticker.ETH)],
            []
        )
        const year = review(2026)

        expect(year.lossesEur).toBeCloseTo(-40)
        expect(year.lossesCount).toBe(1)
        expect(year.gainsEur).toBe(0)
        expect(year.products[0]!.resultEur).toBeCloseTo(-40)
        expect(year.products[0]!.isEstimated).toBe(false)
    })

    it('counts a buy saved without a value at its price', () => {
        const { review } = build(
            [makeTx(Ticker.BTC, '2026-03-01', { quantity: 2, transaction_price: 50 })],
            [makeTd(Ticker.BTC)],
            [price(Ticker.BTC, 2026, 60)]
        )
        const year = review(2026)

        expect(year.investedEur).toBeCloseTo(100)
        expect(year.products[0]!.investedEur).toBeCloseTo(100)
        expect(year.purchases.months[2]!.totalEur).toBeCloseTo(100)
        expect(year.resultEur).toBeCloseTo(20)
    })

    it('counts a staking reward as result', () => {
        const { review } = build(
            [makeTx(Ticker.SOL, '2026-04-01', { type: TransactionType.Reward, quantity: 1 })],
            [makeTd(Ticker.SOL)],
            [price(Ticker.SOL, 2026, 20)]
        )
        const year = review(2026)

        expect(year.products[0]!.investedEur).toBe(0)
        expect(year.products[0]!.resultEur).toBeCloseTo(20)
        expect(year.rewardsCount).toBe(1)
        expect(year.buysCount).toBe(0)
    })

    it('values a USD asset at the year-end rate', () => {
        const { review } = build(
            [
                makeTx(Ticker.VUAA, '2026-02-01', {
                    quantity: 1,
                    value: 100,
                    exchange_rate: 0.8,
                }),
            ],
            [usdEtf, usdRate],
            [price(Ticker.VUAA, 2026, 150), price(Ticker.USD_EUR, 2026, 0.9)]
        )

        expect(review(2026).unrealizedChangeEur).toBeCloseTo(55)
        expect(review(2026).isEstimated).toBe(false)
    })

    it('lists a product held but not bought', () => {
        const { review } = build(
            [makeTx(Ticker.VUAA, '2025-06-01', { quantity: 10, value: 800 })],
            [makeTd(Ticker.VUAA)],
            [price(Ticker.VUAA, 2025, 100), price(Ticker.VUAA, 2026, 110)]
        )

        expect(review(2026).products).toHaveLength(1)
        expect(review(2026).products[0]).toMatchObject({
            ticker: Ticker.VUAA,
            investedEur: 0,
            share: 0,
        })
        expect(review(2026).products[0]!.resultEur).toBeCloseTo(100)
    })

    it('leaves the FX rows out of the products', () => {
        const { review } = build(
            [makeTx(Ticker.USD_EUR, '2026-02-01', { quantity: 10, value: 9 })],
            [usdRate],
            []
        )

        expect(review(2026).products).toEqual([])
    })

    it('orders products by invested and sales by result', () => {
        const sell = (day: string, value: number) =>
            makeTx(Ticker.BTC, day, { type: TransactionType.Sell, quantity: 1, value })
        const { review } = build(
            [
                makeTx(Ticker.BTC, '2026-01-01', { quantity: 3, value: 300 }),
                makeTx(Ticker.ETH, '2026-01-01', { quantity: 1, value: 500 }),
                sell('2026-02-01', 90),
                sell('2026-03-01', 150),
                sell('2026-04-01', 110),
            ],
            [makeTd(Ticker.BTC), makeTd(Ticker.ETH)],
            [price(Ticker.ETH, 2026, 500)]
        )

        expect(review(2026).products.map(({ ticker }) => ticker)).toEqual([Ticker.ETH, Ticker.BTC])
        expect(review(2026).sales.map(({ resultEur }) => Math.round(resultEur))).toEqual([
            50, 10, -10,
        ])
    })

    it('falls back to the last trade price', () => {
        const { review } = build(
            [
                makeTx(Ticker.VUAA, '2026-03-01', { quantity: 10, value: 800 }),
                makeTx(Ticker.VUAA, '2027-01-01', { quantity: 1, value: 999 }),
            ],
            [makeTd(Ticker.VUAA, { curr_price: 999 })],
            [],
            '2027-01-02'
        )

        expect(review(2026).unrealizedChangeEur).toBeCloseTo(0)
        expect(review(2026).products[0]!.isEstimated).toBe(true)
        expect(review(2026).isEstimated).toBe(true)
    })

    it('falls back to the current price without any trade price', () => {
        const { review } = build(
            [makeTx(Ticker.SOL, '2026-04-01', { type: TransactionType.Reward, quantity: 2 })],
            [makeTd(Ticker.SOL, { curr_price: 30 })],
            []
        )

        expect(review(2026).resultEur).toBeCloseTo(60)
        expect(review(2026).isEstimated).toBe(true)
    })

    it('falls back to the current FX rate', () => {
        const { review } = build(
            [
                makeTx(Ticker.VUAA, '2026-02-01', {
                    quantity: 1,
                    value: 100,
                    exchange_rate: 0.8,
                }),
            ],
            [usdEtf, usdRate],
            [price(Ticker.VUAA, 2026, 150)]
        )

        expect(review(2026).unrealizedChangeEur).toBeCloseTo(150 * 0.95 - 80)
        expect(review(2026).isEstimated).toBe(true)
    })

    it('keeps a product with no ticker row', () => {
        const { review } = build(
            [makeTx(Ticker.BTC, '2026-02-01', { quantity: 2, value: 200 })],
            [],
            []
        )

        expect(review(2026).products).toHaveLength(1)
        expect(review(2026).products[0]!.resultEur).toBeCloseTo(0)
        expect(review(2026).products[0]!.isEstimated).toBe(true)
        expect(review(2027).products[0]!.resultEur).toBeCloseTo(0)
        expect(review(2027).products[0]!.isEstimated).toBe(true)
    })

    it('counts 31 December 23:30 in its own year', () => {
        const { review } = build(
            [
                makeTx(Ticker.BTC, '2026-12-31', {
                    buy_date: '2026-12-31 23:30:00',
                    quantity: 2,
                    value: 50,
                }),
                makeTx(Ticker.BTC, '2026-12-31', {
                    buy_date: '2026-12-31 23:30:00',
                    type: TransactionType.Sell,
                    quantity: 1,
                    value: 30,
                }),
            ],
            [makeTd(Ticker.BTC, { curr_price: 25 })],
            [price(Ticker.BTC, 2026, 25)]
        )

        expect(review(2026).investedEur).toBeCloseTo(50)
        expect(review(2026).buysCount).toBe(1)
        expect(review(2026).purchases.months[11]!.totalEur).toBeCloseTo(50)
        expect(review(2026).sales).toHaveLength(1)
        expect(review(2027)).toMatchObject({ transactionsCount: 0, investedEur: 0, sales: [] })
    })

    it('treats the current year as partial', () => {
        const { review } = build(
            [
                makeTx(Ticker.BTC, '2026-02-01', { quantity: 12, value: 1200 }),
                makeTx(Ticker.BTC, '2027-02-01', { quantity: 3, value: 300 }),
            ],
            [makeTd(Ticker.BTC, { curr_price: 110 })],
            [price(Ticker.BTC, 2026, 100)],
            '2027-03-15'
        )

        expect(review(2027)).toMatchObject({ isCurrent: true, investedChangePct: null })
        expect(review(2027).monthlyAverageEur).toBeCloseTo(100)
        expect(review(2027).resultEur).toBeCloseTo(150)
        expect(review(2027).isEstimated).toBe(false)
        expect(review(2026).isCurrent).toBe(false)
        expect(review(2026).monthlyAverageEur).toBeCloseTo(100)
    })

    it('compares with the previous year', () => {
        const { review } = build(
            [
                makeTx(Ticker.BTC, '2025-02-01', { quantity: 2, value: 200 }),
                makeTx(Ticker.BTC, '2026-02-01', { quantity: 3, value: 300 }),
            ],
            [makeTd(Ticker.BTC)],
            []
        )

        expect(review(2026).investedChangePct).toBeCloseTo(50)
        expect(review(2025).investedChangePct).toBeNull()
    })

    it('returns empty years without transactions', () => {
        const { reviews } = build([], [makeTd(Ticker.BTC)], [])

        expect(reviews.map(({ year }) => year)).toEqual([2027, 2026, 2025])
        for (const review of reviews) {
            expect(review).toMatchObject({
                transactionsCount: 0,
                investedEur: 0,
                resultEur: 0,
                products: [],
                sales: [],
            })
        }
    })

    describe('with a mixed portfolio', () => {
        const sell = TransactionType.Sell
        const transactions = [
            makeTx(Ticker.BTC, '2025-02-01', { quantity: 2, value: 200, fee: 1 }),
            makeTx(Ticker.BTC, '2026-05-01', { type: sell, quantity: 1, value: 180, fee: 5 }),
            makeTx(Ticker.ETH, '2025-12-10', { quantity: 1, value: 100 }),
            makeTx(Ticker.ETH, '2026-02-10', { type: sell, quantity: 1, value: 60 }),
            makeTx(Ticker.SOL, '2026-04-01', { type: TransactionType.Reward, quantity: 1 }),
            makeTx(Ticker.VUAA, '2025-02-01', { quantity: 3, value: 300, exchange_rate: 0.8 }),
            // No stored rate: the current one applies
            makeTx(Ticker.VUAA, '2026-07-01', { quantity: 1, value: 120, fee: 2 }),
            makeTx(Ticker.VUAA, '2026-09-01', {
                type: sell,
                quantity: 2,
                value: 260,
                fee: 1,
                exchange_rate: 0.9,
            }),
            // Sells more than it holds: the excess has no cost
            makeTx(Ticker.MON, '2026-01-01', { quantity: 1, value: 10 }),
            makeTx(Ticker.MON, '2026-02-01', { type: sell, quantity: 2, value: 30 }),
            // No stored value: it comes from the price
            makeTx(Ticker.BTC, '2027-01-01', { type: sell, quantity: 0.5, transaction_price: 210 }),
        ]
        const tickerData = [
            makeTd(Ticker.BTC, { curr_price: 200 }),
            makeTd(Ticker.ETH, { curr_price: 90 }),
            makeTd(Ticker.SOL, { curr_price: 25 }),
            makeTd(Ticker.MON, { curr_price: 9 }),
            usdEtf,
            usdRate,
            usdcRate,
        ]
        const prices = [
            price(Ticker.BTC, 2025, 120),
            price(Ticker.BTC, 2026, 150),
            price(Ticker.ETH, 2025, 80),
            price(Ticker.SOL, 2026, 20),
            price(Ticker.VUAA, 2025, 110),
            price(Ticker.VUAA, 2026, 150),
            price(Ticker.USD_EUR, 2025, 0.85),
            price(Ticker.USD_EUR, 2026, 0.9),
        ]

        it.each([
            ['with year-end prices', prices],
            ['without year-end prices', []],
        ])('adds up to the dashboard totals %s', (_, yearEndPrices) => {
            const { reviews } = build(transactions, tickerData, yearEndPrices, '2027-01-02')
            const totals = computePortfolioTotals(
                aggregateHoldings(transactions, tickerData, getCambioRates(tickerData))
            )

            expect(sum(reviews.map(({ resultEur }) => resultEur))).toBeCloseTo(
                totals.totalRealized + totals.unrealizedGl
            )
        })

        it('agrees across products, sales and totals', () => {
            const { reviews } = build(transactions, tickerData, prices, '2027-01-02')

            for (const review of reviews) {
                const { products, sales } = review

                expect(sum(products.map((p) => p.resultEur))).toBeCloseTo(review.resultEur)
                expect(sum(products.map((p) => p.investedEur))).toBeCloseTo(review.investedEur)
                expect(sum(sales.map((s) => s.resultEur))).toBeCloseTo(review.realizedEur)
                expect(review.gainsEur + review.lossesEur).toBeCloseTo(review.realizedEur)
                expect(review.realizedEur + review.unrealizedChangeEur).toBeCloseTo(
                    review.resultEur
                )
            }
        })
    })
})

describe('getYearEndPriceRequests', () => {
    it('asks only for products held at a closed year end', () => {
        const requests = getYearEndPriceRequests(
            [
                makeTx(Ticker.BTC, '2025-02-01', { quantity: 1, value: 100 }),
                makeTx(Ticker.BTC, '2026-02-01', {
                    type: TransactionType.Sell,
                    quantity: 1,
                    value: 100,
                }),
                makeTx(Ticker.VUAA, '2026-03-01', { quantity: 1, value: 100 }),
            ],
            [makeTd(Ticker.BTC), makeTd(Ticker.VUAA), usdRate],
            '2027-01-01'
        )

        expect(requests).toEqual([
            { ticker: Ticker.BTC, year: 2025 },
            { ticker: Ticker.VUAA, year: 2026 },
        ])
    })

    it('includes the year end before the first year', () => {
        const requests = getYearEndPriceRequests(
            [makeTx(Ticker.BTC, '2024-05-01', { quantity: 1, value: 100 })],
            [makeTd(Ticker.BTC)],
            '2027-01-01'
        )

        expect(requests.map(({ year }) => year)).toEqual([2024, 2025, 2026])
    })

    it('adds the FX rows only when a non EUR product is held', () => {
        const requests = getYearEndPriceRequests(
            [
                makeTx(Ticker.BTC, '2025-02-01', { quantity: 1, value: 100 }),
                makeTx(Ticker.VUAA, '2026-02-01', { quantity: 1, value: 100 }),
            ],
            [makeTd(Ticker.BTC), usdEtf, usdRate, usdcRate],
            '2027-01-01'
        )
        const fx = requests.filter(
            ({ ticker }) => ticker === Ticker.USD_EUR || ticker === Ticker.USDC_EUR
        )

        expect(fx).toEqual([
            { ticker: Ticker.USD_EUR, year: 2026 },
            { ticker: Ticker.USDC_EUR, year: 2026 },
        ])
    })

    it('skips products with no ticker row', () => {
        const transactions = [makeTx(Ticker.BTC, '2025-02-01', { quantity: 1, value: 100 })]

        expect(getYearEndPriceRequests(transactions, [], '2027-01-01')).toEqual([])
    })

    it('asks for nothing without transactions', () => {
        expect(getYearEndPriceRequests([], [makeTd(Ticker.BTC), usdRate], '2027-01-01')).toEqual([])
    })
})
