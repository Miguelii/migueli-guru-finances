'use client'

import { useState } from 'react'
import { TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { computePortfolioTotals } from '@/lib/portfolio/calculations'
import { formatCurrency, formatMonthTick } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import type { HoldingSummary } from '@/types/Holding'
import { Currency } from '@/types/core/Currency'
import type { BankBalanceSummary } from '@/types/BankConnection'
import { PROJECTION_MONTHS } from '@/modules/planning/planning-card.constants'
import {
    buildScenarios,
    formatMonthlyContribution,
    getPlanningBase,
    togglePortfolioBase,
    type PortfolioBase,
    type Scenario,
    type ScenarioMilestone,
} from '@/modules/planning/planning-card.helpers'
import { ProjectionChart } from '@/modules/planning/projection-chart'

type Props = {
    holdings: HoldingSummary[]
    bankBalance: BankBalanceSummary
    hidePrices: boolean
}

type ScenarioRowProps = {
    scenario: Scenario
    baseContributionEur: number
    hidePrices: boolean
}

type HorizonBlockProps = {
    milestone: ScenarioMilestone
    isBase: boolean
    hidePrices: boolean
}

type ValueRowProps = {
    label: string
    value: number
    hidePrices: boolean
    isSigned?: boolean
}

type TodayStatProps = {
    label: string
    value: number
    hidePrices: boolean
    isSigned?: boolean
    isLarge?: boolean
}

const currency = Currency.EUR

const ValueRow = ({ label, value, hidePrices, isSigned = false }: ValueRowProps) => {
    return (
        <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd
                className={cn('font-medium tabular-nums', {
                    'blur-sm select-none': hidePrices,
                })}
            >
                {isSigned && value > 0 && '+'}
                {formatCurrency(value, currency, 0)}
            </dd>
        </div>
    )
}

const TodayStat = ({
    label,
    value,
    hidePrices,
    isSigned = false,
    isLarge = false,
}: TodayStatProps) => {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd
                className={cn('truncate font-semibold tabular-nums', {
                    'text-sm': !isLarge,
                    'text-lg tracking-tight': isLarge,
                    'blur-md select-none': hidePrices,
                })}
            >
                {isSigned && value > 0 && '+'}
                {formatCurrency(value, currency, 0)}
            </dd>
        </div>
    )
}

const HorizonBlock = ({ milestone, isBase, hidePrices }: HorizonBlockProps) => (
    <div className="flex min-w-0 flex-col gap-2">
        <h4 className="text-xs text-muted-foreground">
            {milestone.label} · {formatMonthTick(milestone.month)}
        </h4>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p
                className={cn('text-2xl font-semibold tracking-tight tabular-nums', {
                    'blur-md select-none': hidePrices,
                })}
            >
                {formatCurrency(milestone.valueEur, currency, 0)}
            </p>
        </div>
        <dl className="flex flex-col gap-1 text-xs">
            <ValueRow
                label="Deposits"
                value={milestone.depositsEur}
                hidePrices={hidePrices}
                isSigned
            />
            {!isBase && (
                <ValueRow
                    label="vs base"
                    value={milestone.differenceEur}
                    hidePrices={hidePrices}
                    isSigned
                />
            )}
        </dl>
    </div>
)

const ScenarioRow = ({ scenario, baseContributionEur, hidePrices }: ScenarioRowProps) => {
    const isBase = scenario.monthlyContributionEur === baseContributionEur
    const horizons = scenario.milestones.filter((milestone) => milestone.offset > 0)

    return (
        <li className="grid gap-4 p-5 sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-6 lg:p-6">
            <div className="flex items-center gap-2 sm:flex-col sm:items-start">
                <h3 className="flex items-center gap-2 text-sm font-semibold tabular-nums">
                    <span
                        aria-hidden="true"
                        className={cn('size-2.5 shrink-0', scenario.swatchClassName)}
                    />
                    {formatMonthlyContribution(scenario.monthlyContributionEur)}
                </h3>
                {isBase && <Badge variant="outline">Base</Badge>}
            </div>
            <div className="grid grid-cols-2 gap-4 sm:contents">
                {horizons.map((milestone) => (
                    <HorizonBlock
                        key={milestone.offset}
                        milestone={milestone}
                        isBase={isBase}
                        hidePrices={hidePrices}
                    />
                ))}
            </div>
        </li>
    )
}

export function PlanningCard({ holdings, bankBalance, hidePrices }: Props) {
    const totals = computePortfolioTotals(holdings)
    const emergencyFundAvailable =
        bankBalance.isConfigured && !bankBalance.loadFailed && bankBalance.balance !== null
    const emergencyFundEur = emergencyFundAvailable ? (bankBalance.balance ?? 0) : 0
    const [includeEmergencyFund, setIncludeEmergencyFund] = useState(emergencyFundAvailable)
    const [portfolioBase, setPortfolioBase] = useState<PortfolioBase>(null)
    const baseValueEur = getPlanningBase({
        emergencyFundEur,
        investedEur: totals.totalInvested,
        portfolioValueEur: totals.currentValue,
        includeEmergencyFund,
        includeInvested: portfolioBase === 'invested',
        includePortfolioValue: portfolioBase === 'portfolioValue',
    })
    const scenarios = buildScenarios({
        startValueEur: baseValueEur,
        months: PROJECTION_MONTHS,
    })
    const baseContributionEur = scenarios.at(0)?.monthlyContributionEur ?? 0
    const amounts = scenarios
        .map((scenario) => formatCurrency(scenario.monthlyContributionEur, currency, 0))
        .join(', ')

    return (
        <Card className="gap-0 py-0">
            <section
                aria-labelledby="planning-title"
                className="flex flex-col gap-4 border-b p-5 lg:p-6"
            >
                <div className="flex items-center justify-between">
                    <h2
                        id="planning-title"
                        className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
                    >
                        Projection
                    </h2>
                    <TrendingUp aria-hidden="true" className="size-4 text-muted-foreground" />
                </div>
                <p className="max-w-prose text-sm text-muted-foreground">
                    House savings from the selected starting value, adding {amounts} every month.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant={includeEmergencyFund ? 'default' : 'outline'}
                        aria-pressed={includeEmergencyFund}
                        disabled={!emergencyFundAvailable}
                        onClick={() => setIncludeEmergencyFund((current) => !current)}
                    >
                        Emergency Fund
                        <span className={cn('tabular-nums', { 'blur-sm': hidePrices })}>
                            {formatCurrency(emergencyFundEur, currency, 0)}
                        </span>
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={portfolioBase === 'invested' ? 'default' : 'outline'}
                        aria-pressed={portfolioBase === 'invested'}
                        onClick={() =>
                            setPortfolioBase((current) => togglePortfolioBase(current, 'invested'))
                        }
                    >
                        Invested
                        <span className={cn('tabular-nums', { 'blur-sm': hidePrices })}>
                            {formatCurrency(totals.totalInvested, currency, 0)}
                        </span>
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={portfolioBase === 'portfolioValue' ? 'default' : 'outline'}
                        aria-pressed={portfolioBase === 'portfolioValue'}
                        onClick={() =>
                            setPortfolioBase((current) =>
                                togglePortfolioBase(current, 'portfolioValue')
                            )
                        }
                    >
                        Portfolio value
                        <span className={cn('tabular-nums', { 'blur-sm': hidePrices })}>
                            {formatCurrency(totals.currentValue, currency, 0)}
                        </span>
                    </Button>
                </div>
                <dl className="grid grid-cols-1 gap-4 border-t pt-4">
                    <TodayStat
                        label="Starting value"
                        value={baseValueEur}
                        hidePrices={hidePrices}
                        isLarge
                    />
                </dl>
            </section>

            <ol className="flex flex-col divide-y border-b">
                {scenarios.map((scenario) => (
                    <ScenarioRow
                        key={scenario.key}
                        scenario={scenario}
                        baseContributionEur={baseContributionEur}
                        hidePrices={hidePrices}
                    />
                ))}
            </ol>

            <section
                aria-labelledby="projection-chart-title"
                className="flex min-w-0 flex-col gap-4 p-5 lg:p-6"
            >
                <div className="flex flex-col gap-0.5">
                    <h2 id="projection-chart-title" className="text-sm font-semibold">
                        Month by month
                    </h2>
                    <p className="text-xs text-muted-foreground">
                        Projected value for each monthly amount
                    </p>
                </div>
                <ProjectionChart scenarios={scenarios} hidePrices={hidePrices} />
            </section>
        </Card>
    )
}
