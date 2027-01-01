'use client'

import { useQueryState } from 'nuqs'
import { paramsUrlKeys, wrappYearParser } from '@/lib/core/searchParams'
import { YearPicker } from '@/modules/year-review/year-picker'
import { YearProductsCard } from '@/modules/year-review/year-products-card'
import { YearReviewKpis } from '@/modules/year-review/year-review-kpis'
import { resolveReview } from '@/modules/year-review/year-review.helpers'
import type { Ticker } from '@/types/core/Ticker'
import type { TickerData } from '@/types/Transaction'
import type { YearReview as YearReviewData } from '@/types/YearReview'

type Props = {
    // One review per year, newest first
    reviews: YearReviewData[]
    tickerData: TickerData[]
    hidePrices: boolean
}

export function YearReview({ reviews, tickerData, hidePrices }: Props) {
    // Every year is already here: changing it never goes back to the server
    const [requestedYear, setYear] = useQueryState(
        paramsUrlKeys.wrapp_year!,
        wrappYearParser.withOptions({ shallow: true })
    )
    const review = resolveReview(reviews, requestedYear)
    const tickerMap = new Map<Ticker, TickerData>(tickerData.map((td) => [td.ticker, td]))

    return (
        <>
            <YearPicker
                reviews={reviews}
                year={review.year}
                onYearChange={(year) => void setYear(year)}
            />
            <YearReviewKpis review={review} hidePrices={hidePrices} />
            <YearProductsCard review={review} tickerMap={tickerMap} hidePrices={hidePrices} />
        </>
    )
}
