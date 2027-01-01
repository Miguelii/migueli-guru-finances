import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { MonthlyPurchasesChart } from '@/modules/monthly-purchases/monthly-purchases-chart'
import { getMonthsSummary } from '@/modules/year-review/year-review.helpers'
import type { Ticker } from '@/types/core/Ticker'
import type { TickerData } from '@/types/Transaction'
import type { YearReview } from '@/types/YearReview'

type Props = {
    review: YearReview
    tickerMap: Map<Ticker, TickerData>
    hidePrices: boolean
}

export function YearInvestedCard({ review, tickerMap, hidePrices }: Props) {
    const hasPurchases = review.purchases.bestMonth !== null

    return (
        <Card className="min-w-0">
            <CardHeader>
                <CardTitle>Invested per month</CardTitle>
                <CardDescription
                    className={cn({ 'blur-sm select-none': hidePrices && hasPurchases })}
                >
                    {getMonthsSummary(review)}
                </CardDescription>
            </CardHeader>
            {hasPurchases && (
                <CardContent>
                    <MonthlyPurchasesChart
                        purchases={review.purchases}
                        tickerMap={tickerMap}
                        year={review.year}
                        hidePrices={hidePrices}
                    />
                </CardContent>
            )}
        </Card>
    )
}
