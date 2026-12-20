import type { Metadata } from 'next'
import { searchParamsCache } from '@/lib/core/searchParams'
import { getPortfolioData } from '@/lib/portfolio/portfolio-data.server'
import { PlanningCard } from '@/modules/planning/planning-card'

export const metadata: Metadata = {
    title: 'Planning | Migueli Guru Finances',
}

type Props = PageProps<'/portfolio/planning'>

export default async function PlanningPage(props: Props) {
    const [{ holdings, transactions }, searchParams] = await Promise.all([
        getPortfolioData(),
        searchParamsCache.parse(props.searchParams),
    ])

    const hidePrices = searchParams.hide_prices

    return (
        <main className="flex flex-col gap-6 mb-24 min-w-0" id="main">
            <PlanningCard holdings={holdings} transactions={transactions} hidePrices={hidePrices} />
        </main>
    )
}
