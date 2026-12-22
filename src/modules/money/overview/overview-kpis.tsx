import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { Currency } from '@/types/core/Currency'
import type { BankBalanceSummary } from '@/types/BankConnection'
import type { MonthOverview } from '@/types/Money'
import {
    formatDateTime,
    toDisplayCurrency,
} from '@/modules/emergency-fund/emergency-fund-card.helpers'

type Props = {
    overview: MonthOverview
    checking: BankBalanceSummary
    hidePrices: boolean
}

type KpiProps = {
    title: string
    hint?: string
    valueClassName?: string
    hidePrices: boolean
    children: string
}

const Kpi = ({ title, hint, valueClassName, hidePrices, children }: KpiProps) => (
    <Card className="gap-1">
        <CardContent className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">{title}</dt>
            <dd
                className={cn('text-xl font-semibold tracking-tight tabular-nums', valueClassName, {
                    'blur-md select-none': hidePrices,
                })}
            >
                {children}
            </dd>
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </CardContent>
    </Card>
)

export function OverviewKpis({ overview, checking, hidePrices }: Props) {
    const eur = (value: number) => formatCurrency(value, Currency.EUR)
    const hasBalance = checking.balance !== null

    return (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi title="Money in" valueClassName="text-success" hidePrices={hidePrices}>
                {eur(overview.moneyIn)}
            </Kpi>
            <Kpi title="Money out" hidePrices={hidePrices}>
                {eur(overview.moneyOut)}
            </Kpi>
            <Kpi
                title="Net"
                valueClassName={overview.net >= 0 ? 'text-success' : 'text-destructive'}
                hidePrices={hidePrices}
            >
                {eur(overview.net)}
            </Kpi>
            <Kpi
                title="Checking balance"
                hint={
                    checking.balanceUpdatedAt
                        ? `Updated ${formatDateTime(checking.balanceUpdatedAt)}`
                        : undefined
                }
                hidePrices={hidePrices}
            >
                {hasBalance
                    ? formatCurrency(checking.balance ?? 0, toDisplayCurrency(checking.currency))
                    : 'Not available'}
            </Kpi>
        </dl>
    )
}
