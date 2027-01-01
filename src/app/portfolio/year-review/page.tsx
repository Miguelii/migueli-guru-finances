import type { Metadata } from 'next'
import { SNAPSHOT_TIME_ZONE } from '@/lib/constants/portfolio-snapshots'
import { searchParamsCache } from '@/lib/core/searchParams'
import { getPortfolioData } from '@/lib/portfolio/portfolio-data.server'
import { toDateKey } from '@/lib/portfolio/portfolio-snapshots'
import { YearReview } from '@/modules/year-review/year-review'

export const metadata: Metadata = {
    title: 'SpotifyIshWrapp | Migueli Guru Finances',
}

type Props = PageProps<'/portfolio/year-review'>

export default async function YearReviewPage(props: Props) {
    const [{ transactions, data, rates }, searchParams] = await Promise.all([
        getPortfolioData(),
        searchParamsCache.parse(props.searchParams),
    ])

    return (
        <main className="mb-24 flex min-w-0 flex-col gap-4" id="main">
            <YearReview
                transactions={transactions}
                tickerData={data}
                rates={rates}
                today={toDateKey(new Date(), SNAPSHOT_TIME_ZONE)}
                hidePrices={searchParams.hide_prices}
            />
        </main>
    )
}
