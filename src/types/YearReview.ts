import type { MonthlyPurchasesEur } from '@/lib/portfolio/transactions-summary'
import type { Ticker } from '@/types/core/Ticker'
import type { Transaction } from '@/types/Transaction'

export type YearEndPriceRequest = { ticker: Ticker; year: number }

/** Closing price on 31 December of `year`, in the asset currency */
export type YearEndPrice = YearEndPriceRequest & { price: number }

export type YearReviewProduct = {
    ticker: Ticker
    investedEur: number
    /** Share of the year's purchases, in percent */
    share: number
    realizedEur: number
    unrealizedChangeEur: number
    resultEur: number
    /** Against the value at the start of the year plus its purchases, `null` when both are zero */
    resultPct: number | null
    /** A fallback price or FX rate was used at the start or the end of the year */
    isEstimated: boolean
}

export type YearReviewSale = {
    id: string
    ticker: Ticker
    soldAt: Transaction['buy_date']
    /** Value minus the sale fee, so `proceedsEur - costEur` is the result */
    proceedsEur: number
    costEur: number
    resultEur: number
}

export type YearReview = {
    year: number
    isCurrent: boolean
    transactionsCount: number
    buysCount: number
    rewardsCount: number
    feesEur: number
    investedEur: number
    /** Against the previous year, `null` when not comparable */
    investedChangePct: number | null
    monthlyAverageEur: number
    resultEur: number
    /** Same base as the products, over all of them */
    resultPct: number | null
    realizedEur: number
    unrealizedChangeEur: number
    gainsEur: number
    gainsCount: number
    /** Zero or negative */
    lossesEur: number
    lossesCount: number
    isEstimated: boolean
    products: YearReviewProduct[]
    sales: YearReviewSale[]
    purchases: MonthlyPurchasesEur
}
