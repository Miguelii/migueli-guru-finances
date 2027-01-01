'use client'

import { useQueryState } from 'nuqs'
import { paramsUrlKeys, wrappYearParser } from '@/lib/core/searchParams'
import { MissingPricesNotice } from '@/modules/year-review/missing-prices-notice'
import { useYearReviews } from '@/modules/year-review/use-year-reviews'
import { YearComparisonCard } from '@/modules/year-review/year-comparison-card'
import { YearInvestedCard } from '@/modules/year-review/year-invested-card'
import { YearPicker } from '@/modules/year-review/year-picker'
import { YearProductsCard } from '@/modules/year-review/year-products-card'
import { YearReviewKpis } from '@/modules/year-review/year-review-kpis'
import { resolveReview } from '@/modules/year-review/year-review.helpers'
import { YearSalesCard } from '@/modules/year-review/year-sales-card'
import type { Ticker } from '@/types/core/Ticker'
import type { CambioRates, TickerData, Transaction } from '@/types/Transaction'

type Props = {
    transactions: Transaction[]
    tickerData: TickerData[]
    rates: CambioRates
    // Current day, `YYYY-MM-DD`: comes from the server so both renders agree on it
    today: string
    hidePrices: boolean
}

export function YearReview({ transactions, tickerData, rates, today, hidePrices }: Props) {
    const { reviews, isLoadingPrices, hasMissingPrices, retryPrices } = useYearReviews({
        transactions,
        tickerData,
        rates,
        today,
    })
    // Every year is already here: changing it never goes back to the server
    const [requestedYear, setYear] = useQueryState(
        paramsUrlKeys.wrapp_year!,
        wrappYearParser.withOptions({ shallow: true })
    )
    const review = resolveReview(reviews, requestedYear)
    const tickerMap = new Map<Ticker, TickerData>(tickerData.map((td) => [td.ticker, td]))

    const openYear = (year: number) => void setYear(year)

    return (
        <>
            <YearPicker reviews={reviews} year={review.year} onYearChange={openYear} />
            {hasMissingPrices && <MissingPricesNotice onRetry={retryPrices} />}
            <YearReviewKpis
                review={review}
                isLoadingPrices={isLoadingPrices}
                hidePrices={hidePrices}
            />
            <YearProductsCard
                review={review}
                tickerMap={tickerMap}
                isLoadingPrices={isLoadingPrices}
                hidePrices={hidePrices}
            />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                <YearInvestedCard review={review} tickerMap={tickerMap} hidePrices={hidePrices} />
                <YearComparisonCard
                    reviews={reviews}
                    year={review.year}
                    isLoadingPrices={isLoadingPrices}
                    hidePrices={hidePrices}
                    onYearChange={openYear}
                />
            </div>
            <YearSalesCard review={review} tickerMap={tickerMap} hidePrices={hidePrices} />
        </>
    )
}
