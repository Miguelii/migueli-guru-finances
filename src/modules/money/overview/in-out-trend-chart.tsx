'use client'

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartTooltip,
    ChartTooltipContent,
} from '@/components/ui/chart'
import { formatCompactEur } from '@/lib/portfolio/formaters'
import { TREND_CHART_CONFIG } from '@/modules/money/overview/overview.constants'
import type { TrendPoint } from '@/modules/money/overview/overview.helpers'

type Props = {
    data: TrendPoint[]
    hidePrices: boolean
}

export function InOutTrendChart({ data, hidePrices }: Props) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Money in vs money out</CardTitle>
                <CardDescription>The last {data.length} months.</CardDescription>
            </CardHeader>
            <CardContent>
                <figure>
                    <figcaption className="sr-only">
                        Money in and money out for each of the last {data.length} months
                    </figcaption>
                    <ChartContainer config={TREND_CHART_CONFIG} className="aspect-auto h-60 w-full">
                        <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                            <CartesianGrid vertical={false} strokeDasharray="3 3" />
                            <XAxis
                                dataKey="label"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                width={56}
                                tickFormatter={(value: number) =>
                                    hidePrices ? '' : formatCompactEur(value)
                                }
                            />
                            {!hidePrices && (
                                <ChartTooltip
                                    cursor={{ fill: 'var(--color-muted)', opacity: 0.5 }}
                                    content={<ChartTooltipContent />}
                                />
                            )}
                            <ChartLegend content={<ChartLegendContent />} />
                            <Bar
                                dataKey="moneyIn"
                                fill="var(--color-moneyIn)"
                                radius={[3, 3, 0, 0]}
                                isAnimationActive={false}
                            />
                            <Bar
                                dataKey="moneyOut"
                                fill="var(--color-moneyOut)"
                                radius={[3, 3, 0, 0]}
                                isAnimationActive={false}
                            />
                        </BarChart>
                    </ChartContainer>
                </figure>
            </CardContent>
        </Card>
    )
}
