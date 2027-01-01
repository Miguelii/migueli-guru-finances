import { FIRST_YEAR } from '@/lib/constants/transactions'
import { buildFifoLedger, type FifoLedger } from '@/lib/portfolio/fifo-ledger'
import { processTransactions, QUANTITY_EPSILON, txToEurRate } from '@/lib/portfolio/fifo'
import {
    aggregateMonthlyPurchasesEur,
    summarizeTransactions,
} from '@/lib/portfolio/transactions-summary'
import {
    getStateAt,
    getTransactionYear,
    type PriceContext,
    type ProductState,
} from '@/lib/portfolio/year-end-valuation'
import { Currency } from '@/types/core/Currency'
import type { Ticker } from '@/types/core/Ticker'
import { TickerType } from '@/types/core/TickerType'
import {
    TransactionType,
    type CambioRates,
    type TickerData,
    type Transaction,
} from '@/types/Transaction'
import type {
    YearEndPrice,
    YearEndPriceRequest,
    YearReview,
    YearReviewProduct,
    YearReviewSale,
} from '@/types/YearReview'

const MONTHS = 12

function parseYear(today: string): number {
    return Number(today.slice(0, 4))
}

/**
 * Transactions without the FX rows, which only hold exchange rates.
 *
 * @param transactions - All transactions.
 * @param tickerMap - Ticker metadata by ticker.
 */
function withoutCambio(
    transactions: Transaction[],
    tickerMap: Map<Ticker, TickerData>
): Transaction[] {
    return transactions.filter((tx) => tickerMap.get(tx.ticker_id)?.type !== TickerType.Cambio)
}

/**
 * Fills in the value of the trades saved with only a price and a quantity. FIFO already counts
 * them that way, but the monthly purchases skip a trade with no value.
 *
 * @param tx - The transaction.
 */
function withTradeValue(tx: Transaction): Transaction {
    if (tx.type !== TransactionType.Buy && tx.type !== TransactionType.Sell) return tx
    return { ...tx, value: tx.value ?? (tx.transaction_price ?? 0) * (tx.quantity ?? 0) }
}

function toSale(tx: Transaction, ledger: FifoLedger, context: PriceContext): YearReviewSale {
    const currency = context.tickerMap.get(tx.ticker_id)?.currency ?? Currency.EUR
    const proceedsEur = ((tx.value ?? 0) - tx.fee) * txToEurRate(tx, currency, context.rates)
    const costEur = ledger.sells.get(tx.id)?.costEur ?? 0

    return {
        id: tx.id,
        ticker: tx.ticker_id,
        soldAt: tx.buy_date,
        proceedsEur,
        costEur,
        resultEur: proceedsEur - costEur,
    }
}

/**
 * Yearly return in percent, or `null` when there was no money at work (only free rewards).
 *
 * @param resultEur - Result of the year.
 * @param startValueEur - What was held was worth this much when the year started.
 * @param investedEur - Bought during the year.
 */
function getResultPct(
    resultEur: number,
    startValueEur: number,
    investedEur: number
): number | null {
    const baseEur = startValueEur + investedEur
    return baseEur > 0 ? (resultEur / baseEur) * 100 : null
}

function sumBy<T>(items: T[], getValue: (item: T) => number): number {
    return items.reduce((total, item) => total + getValue(item), 0)
}

/**
 * Lists the 31 December prices the review needs: each product held at the end of a closed
 * year (from the year before the first one shown, the starting point of its result), plus
 * the FX rows when one of them is not in EUR.
 *
 * @param transactions - All transactions (any order).
 * @param tickerData - Ticker metadata. Products without a row are skipped.
 * @param today - Current day, `YYYY-MM-DD`.
 */
export function getYearEndPriceRequests(
    transactions: Transaction[],
    tickerData: TickerData[],
    today: string
): YearEndPriceRequest[] {
    const tickerMap = new Map(tickerData.map((td) => [td.ticker, td]))
    const byTicker = Map.groupBy(withoutCambio(transactions, tickerMap), (tx) => tx.ticker_id)
    const cambioTickers = tickerData.filter((td) => td.type === TickerType.Cambio)
    const noRates: CambioRates = { usdToEur: 0, usdcToEur: 0 }
    const requests: YearEndPriceRequest[] = []

    for (let year = FIRST_YEAR - 1; year < parseYear(today); year++) {
        const held = [...byTicker].flatMap(([ticker, txs]) => {
            const td = tickerMap.get(ticker)
            if (!td) return []

            const { totalQuantity } = processTransactions(
                txs.filter((tx) => getTransactionYear(tx) <= year),
                td.currency,
                noRates
            )
            return totalQuantity > QUANTITY_EPSILON ? [td] : []
        })
        const needsRates = held.some((td) => td.currency !== Currency.EUR)

        for (const { ticker } of needsRates ? [...held, ...cambioTickers] : held) {
            requests.push({ ticker, year })
        }
    }

    return requests
}

/**
 * Builds the review of every year, from the first one shown to the current one (newest first).
 * The result of a product in a year is what its sales realized plus how much its unrealized
 * gain moved between the two year ends, so the money put in never counts as profit.
 *
 * @param transactions - All transactions (any order). Filtering them first would change which
 * lots each sale consumes.
 * @param tickerData - Ticker metadata with current prices.
 * @param rates - Current exchange rates (fallback).
 * @param yearEndPrices - Closes asked for by {@link getYearEndPriceRequests}. Missing ones are
 * replaced by an estimate and flagged.
 * @param today - Current day, `YYYY-MM-DD`.
 */
export function buildYearReviews(
    transactions: Transaction[],
    tickerData: TickerData[],
    rates: CambioRates,
    yearEndPrices: YearEndPrice[],
    today: string
): YearReview[] {
    const tickerMap = new Map(tickerData.map((td) => [td.ticker, td]))
    const currencyMap = new Map(tickerData.map((td) => [td.ticker, td.currency]))
    const currentYear = parseYear(today)
    const context: PriceContext = { tickerMap, rates, yearEndPrices, currentYear }
    const products = withoutCambio(transactions, tickerMap).map((tx) => withTradeValue(tx))
    const ledger = buildFifoLedger(products, tickerData, rates)
    const byTicker = Map.groupBy(products, (tx) => tx.ticker_id)
    const reviews: YearReview[] = []
    let previousStates = new Map(
        [...byTicker].map(([ticker, txs]) => [
            ticker,
            getStateAt(ticker, txs, FIRST_YEAR - 1, context),
        ])
    )

    for (let year = FIRST_YEAR; year <= currentYear; year++) {
        const states = new Map(
            [...byTicker].map(([ticker, txs]) => [ticker, getStateAt(ticker, txs, year, context)])
        )
        const review = buildYearReview({
            year,
            transactions: products.filter((tx) => getTransactionYear(tx) === year),
            previousStates,
            states,
            ledger,
            currencyMap,
            context,
            tickerData,
            elapsedMonths: year === currentYear ? Number(today.slice(5, 7)) : MONTHS,
            previousInvestedEur: reviews[0]?.investedEur ?? 0,
        })

        reviews.unshift(review)
        previousStates = states
    }

    return reviews
}

type YearInput = {
    year: number
    /** Only the transactions of the year */
    transactions: Transaction[]
    /** State of each product at the end of the previous year */
    previousStates: Map<Ticker, ProductState>
    states: Map<Ticker, ProductState>
    ledger: FifoLedger
    currencyMap: Map<Ticker, Currency>
    context: PriceContext
    tickerData: TickerData[]
    elapsedMonths: number
    previousInvestedEur: number
}

function buildYearReview(input: YearInput): YearReview {
    const { year, transactions, previousStates, states, context } = input
    const isCurrent = year === context.currentYear
    const purchases = aggregateMonthlyPurchasesEur(
        transactions,
        input.tickerData,
        context.rates,
        year
    )
    const purchasesByTicker = new Map(purchases.assets.map((asset) => [asset.ticker, asset]))
    const tradedTickers = new Set(transactions.map((tx) => tx.ticker_id))

    const products = [...states]
        .flatMap(([ticker, end]): YearReviewProduct[] => {
            const start = previousStates.get(ticker)
            const wasHeld = (start?.quantity ?? 0) > 0 || end.quantity > 0
            if (!wasHeld && !tradedTickers.has(ticker)) return []

            const purchase = purchasesByTicker.get(ticker)
            const realizedEur = end.realizedEur - (start?.realizedEur ?? 0)
            const unrealizedChangeEur = end.unrealizedEur - (start?.unrealizedEur ?? 0)
            const resultEur = realizedEur + unrealizedChangeEur
            const investedEur = purchase?.totalEur ?? 0

            return [
                {
                    ticker,
                    investedEur,
                    share: purchase?.share ?? 0,
                    realizedEur,
                    unrealizedChangeEur,
                    resultEur,
                    resultPct: getResultPct(resultEur, start?.valueEur ?? 0, investedEur),
                    isEstimated: end.isEstimated || (start?.isEstimated ?? false),
                },
            ]
        })
        .toSorted((a, b) => b.investedEur - a.investedEur || b.resultEur - a.resultEur)

    const resultEur = sumBy(products, (product) => product.resultEur)
    const startValueEur = sumBy([...previousStates.values()], (state) => state.valueEur)

    const sales = transactions
        .filter((tx) => tx.type === TransactionType.Sell)
        .map((tx) => toSale(tx, input.ledger, context))
        .toSorted((a, b) => b.resultEur - a.resultEur)
    const gains = sales.filter((sale) => sale.resultEur > 0)
    const losses = sales.filter((sale) => sale.resultEur < 0)

    const { feesEur, rewardsCount } = summarizeTransactions(
        transactions,
        input.currencyMap,
        context.rates
    )
    const isComparable = !isCurrent && input.previousInvestedEur > 0

    return {
        year,
        isCurrent,
        transactionsCount: transactions.length,
        buysCount: transactions.filter((tx) => tx.type === TransactionType.Buy).length,
        rewardsCount,
        feesEur,
        investedEur: purchases.totalEur,
        investedChangePct: isComparable
            ? (purchases.totalEur / input.previousInvestedEur - 1) * 100
            : null,
        monthlyAverageEur: purchases.totalEur / input.elapsedMonths,
        resultEur,
        resultPct: getResultPct(resultEur, startValueEur, purchases.totalEur),
        realizedEur: sumBy(products, (product) => product.realizedEur),
        unrealizedChangeEur: sumBy(products, (product) => product.unrealizedChangeEur),
        gainsEur: sumBy(gains, (sale) => sale.resultEur),
        gainsCount: gains.length,
        lossesEur: sumBy(losses, (sale) => sale.resultEur),
        lossesCount: losses.length,
        isEstimated: products.some((product) => product.isEstimated),
        products,
        sales,
        purchases,
    }
}
