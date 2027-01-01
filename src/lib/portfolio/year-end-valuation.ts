import { processTransactions, QUANTITY_EPSILON } from '@/lib/portfolio/fifo'
import { getTransactionUnitPrice } from '@/lib/portfolio/portfolio-snapshots'
import { getCambioRates, toEur } from '@/lib/utils'
import { Currency } from '@/types/core/Currency'
import type { Ticker } from '@/types/core/Ticker'
import type { CambioRates, TickerData, Transaction } from '@/types/Transaction'
import type { YearEndPrice } from '@/types/YearReview'

/** Accumulated result of a product at a moment in time */
export type ProductState = {
    quantity: number
    /** Market value of what is held */
    valueEur: number
    realizedEur: number
    unrealizedEur: number
    isEstimated: boolean
}

export type PriceContext = {
    tickerMap: Map<Ticker, TickerData>
    /** Current rates, also the fallback for transactions without a stored rate */
    rates: CambioRates
    yearEndPrices: YearEndPrice[]
    currentYear: number
}

// Sliced from the string: a `Date` could move 31 December into the next year
export function getTransactionYear(tx: Transaction): number {
    return Number(tx.buy_date.slice(0, 4))
}

/**
 * Price of a product at the end of a year, in its currency: the year-end close (the current
 * price for the running year), then the last price it was traded at until then, then its
 * current price.
 *
 * @param ticker - Product to price.
 * @param year - Year whose end is priced.
 * @param held - The product's transactions until then.
 * @param context - Ticker metadata and prices.
 */
function getPriceAt(ticker: Ticker, year: number, held: Transaction[], context: PriceContext) {
    const { tickerMap, yearEndPrices, currentYear } = context
    const currentPrice = tickerMap.get(ticker)?.curr_price
    const exact =
        year === currentYear
            ? currentPrice
            : yearEndPrices.find((item) => item.ticker === ticker && item.year === year)?.price

    if (exact !== undefined) return { price: exact, isEstimated: false }

    const lastTradePrice = held
        .toSorted((a, b) => b.buy_date.localeCompare(a.buy_date))
        .map((tx) => getTransactionUnitPrice(tx))
        .find((price) => price !== undefined)

    return { price: lastTradePrice ?? currentPrice ?? 0, isEstimated: true }
}

/**
 * EUR value of one unit of a currency at the end of a year, falling back to the current rate.
 *
 * @param currency - Currency of the product.
 * @param year - Year whose end is valued.
 * @param context - Current rates and year-end prices (which include the FX rows).
 */
function getRateAt(currency: Currency, year: number, context: PriceContext) {
    const currentRate = toEur(1, currency, context.rates)
    if (currency === Currency.EUR || year === context.currentYear) {
        return { rate: currentRate, isEstimated: false }
    }

    const yearRates = getCambioRates(
        context.yearEndPrices
            .filter((item) => item.year === year)
            .map(({ ticker, price }) => ({ ticker, curr_price: price }))
    )
    const rate = toEur(1, currency, yearRates)

    return rate > 0 ? { rate, isEstimated: false } : { rate: currentRate, isEstimated: true }
}

/**
 * Realized and unrealized result a product had accumulated by the end of a year.
 *
 * @param ticker - Product to value.
 * @param transactions - Every transaction of the product.
 * @param year - Year whose end is the cut (the running year includes everything).
 * @param context - Ticker metadata and prices.
 */
export function getStateAt(
    ticker: Ticker,
    transactions: Transaction[],
    year: number,
    context: PriceContext
): ProductState {
    const held = transactions.filter(
        (tx) => year === context.currentYear || getTransactionYear(tx) <= year
    )
    const currency = context.tickerMap.get(ticker)?.currency ?? Currency.EUR
    const { totalQuantity, totalInvestedEur, realizedGlEur } = processTransactions(
        held,
        currency,
        context.rates
    )

    if (totalQuantity <= QUANTITY_EPSILON) {
        return {
            quantity: 0,
            valueEur: 0,
            realizedEur: realizedGlEur,
            unrealizedEur: 0,
            isEstimated: false,
        }
    }

    const { price, isEstimated: isPriceEstimated } = getPriceAt(ticker, year, held, context)
    const { rate, isEstimated: isRateEstimated } = getRateAt(currency, year, context)

    const valueEur = totalQuantity * price * rate

    return {
        quantity: totalQuantity,
        valueEur,
        realizedEur: realizedGlEur,
        unrealizedEur: valueEur - totalInvestedEur,
        isEstimated: isPriceEstimated || isRateEstimated,
    }
}
