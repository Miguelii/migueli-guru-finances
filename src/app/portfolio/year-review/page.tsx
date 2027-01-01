import type { Metadata } from 'next'
import { createCaller } from '@/_bff/trpc/caller'
import { SNAPSHOT_TIME_ZONE } from '@/lib/constants/portfolio-snapshots'
import { searchParamsCache } from '@/lib/core/searchParams'
import { getPortfolioData } from '@/lib/portfolio/portfolio-data.server'
import { toDateKey } from '@/lib/portfolio/portfolio-snapshots'
import { buildYearReviews, getYearEndPriceRequests } from '@/lib/portfolio/year-review'
import { YearReview } from '@/modules/year-review/year-review'

export const metadata: Metadata = {
    title: 'SpotifyIshWrapp | Migueli Guru Finances',
}

type Props = PageProps<'/portfolio/year-review'>

export default async function YearReviewPage(props: Props) {
    const [trpc, { transactions, data, rates }, searchParams] = await Promise.all([
        createCaller(),
        getPortfolioData(),
        searchParamsCache.parse(props.searchParams),
    ])

    const today = toDateKey(new Date(), SNAPSHOT_TIME_ZONE)
    const yearEndPrices = await trpc.assets.getYearEndPrices({
        requests: getYearEndPriceRequests(transactions, data, today),
    })

    return (
        <main className="mb-24 flex min-w-0 flex-col gap-4" id="main">
            <YearReview
                reviews={buildYearReviews(transactions, data, rates, yearEndPrices, today)}
                tickerData={data}
                hidePrices={searchParams.hide_prices}
            />
        </main>
    )
}
