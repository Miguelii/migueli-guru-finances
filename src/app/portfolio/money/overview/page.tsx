import type { Metadata } from 'next'
import { createCaller } from '@/_bff/trpc/caller'
import { searchParamsCache } from '@/lib/core/searchParams'
import { buildMonthOptions, currentMonthKey } from '@/lib/money/month'
import { BankPurpose } from '@/types/BankConnection'
import { BankConnectionToast } from '@/modules/emergency-fund/bank-connection-toast'
import { CheckingAccountState } from '@/modules/money/checking-account/checking-account-state'
import { MonthPicker } from '@/modules/money/month-picker'
import { InOutTrendChart } from '@/modules/money/overview/in-out-trend-chart'
import { OverviewKpis } from '@/modules/money/overview/overview-kpis'
import { toChartSlices, toTrendData } from '@/modules/money/overview/overview.helpers'
import { TopMerchants } from '@/modules/money/overview/top-merchants'
import { WhereItCameFrom } from '@/modules/money/overview/where-it-came-from'
import { WhereItWentChart } from '@/modules/money/overview/where-it-went-chart'

export const metadata: Metadata = {
    title: 'Overview | Money | Migueli Guru Finances',
}

type Props = PageProps<'/portfolio/money/overview'>

export default async function MoneyOverviewPage(props: Props) {
    const trpc = await createCaller()
    const searchParams = await searchParamsCache.parse(props.searchParams)
    const current = currentMonthKey()
    const month = searchParams.money_month ?? current
    const hidePrices = searchParams.hide_prices

    const [{ overview, trend, categories }, months, checking] = await Promise.all([
        trpc.money.getOverview({ month }),
        trpc.money.getMovementMonths(),
        trpc.bank.get({ purpose: BankPurpose.Checking }),
    ])

    return (
        <main className="mb-24 flex min-w-0 flex-col gap-4" id="main">
            {/* Reports the result of the bank connection flow, the callback lands here */}
            <BankConnectionToast />
            <CheckingAccountState summary={checking} />
            <div className="flex justify-end">
                <MonthPicker months={buildMonthOptions(months, month, current)} value={month} />
            </div>
            <OverviewKpis overview={overview} checking={checking} hidePrices={hidePrices} />
            <div className="grid gap-4 lg:grid-cols-2">
                <WhereItWentChart
                    slices={toChartSlices(overview.spending, categories)}
                    hidePrices={hidePrices}
                />
                <WhereItCameFrom
                    slices={toChartSlices(overview.income, categories)}
                    hidePrices={hidePrices}
                />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                <TopMerchants merchants={overview.topMerchants} hidePrices={hidePrices} />
                <InOutTrendChart data={toTrendData(trend)} hidePrices={hidePrices} />
            </div>
        </main>
    )
}
