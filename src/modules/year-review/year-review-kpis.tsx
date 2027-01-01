import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { SignedAmount } from '@/modules/year-review/signed-amount'
import {
    getInvestedHint,
    getResultHint,
    getSalesHint,
} from '@/modules/year-review/year-review.helpers'
import { Currency } from '@/types/core/Currency'
import type { YearReview } from '@/types/YearReview'

type Props = {
    review: YearReview
    isLoadingPrices: boolean
    hidePrices: boolean
}

type KpiProps = {
    title: string
    hint: string
    // Only for hints that contain an amount
    isHintBlurred?: boolean
    children: ReactNode
}

const Kpi = ({ title, hint, isHintBlurred = false, children }: KpiProps) => (
    <Card className="gap-1">
        <CardContent className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">{title}</dt>
            <dd className="text-xl font-semibold tracking-tight tabular-nums">{children}</dd>
            <dd
                className={cn('text-xs text-muted-foreground', {
                    'blur-sm select-none': isHintBlurred,
                })}
            >
                {hint}
            </dd>
        </CardContent>
    </Card>
)

export function YearReviewKpis({ review, isLoadingPrices, hidePrices }: Props) {
    return (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi title="Invested" hint={getInvestedHint(review)}>
                <span className={cn({ 'blur-sm select-none': hidePrices })}>
                    {formatCurrency(review.investedEur, Currency.EUR)}
                </span>
            </Kpi>
            <Kpi
                title="Result of the year"
                hint={getResultHint(review, isLoadingPrices)}
                isHintBlurred={hidePrices}
            >
                <SignedAmount
                    value={review.resultEur}
                    hidePrices={hidePrices}
                    isLoading={isLoadingPrices}
                />
            </Kpi>
            <Kpi title="Gains from sales" hint={getSalesHint(review.gainsCount, 'gain')}>
                <SignedAmount value={review.gainsEur} hidePrices={hidePrices} />
            </Kpi>
            <Kpi title="Losses from sales" hint={getSalesHint(review.lossesCount, 'loss')}>
                <SignedAmount value={review.lossesEur} hidePrices={hidePrices} />
            </Kpi>
        </dl>
    )
}
