'use client'

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import type { MonthlyPurchasesEur } from '@/lib/portfolio/transactions-summary'
import type { Ticker } from '@/types/core/Ticker'
import type { TickerData } from '@/types/Transaction'
import { MonthlyPurchasesAxisTick } from '@/modules/monthly-purchases/monthly-purchases-axis-tick'
import {
    buildChartConfig,
    buildChartData,
    buildChartSeries,
} from '@/modules/monthly-purchases/monthly-purchases-card.helpers'

type Props = {
    purchases: MonthlyPurchasesEur
    tickerMap: Map<Ticker, TickerData>
    year: number
    hidePrices: boolean
}

export function MonthlyPurchasesChart({ purchases, tickerMap, year, hidePrices }: Props) {
    const series = buildChartSeries(purchases, tickerMap)
    const chartData = buildChartData(purchases, series)

    return (
        <figure>
            <figcaption className="sr-only">
                Purchases per month in {year}, stacked by asset, with each monthly total in euros
                shown below the month
            </figcaption>
            <ChartContainer config={buildChartConfig(series)} className="aspect-auto h-56 w-full">
                <BarChart data={chartData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tickMargin={8}
                        height={34}
                        interval={0}
                        tick={
                            <MonthlyPurchasesAxisTick
                                monthlyTotals={chartData.map((point) => point.totalEur)}
                                hidePrices={hidePrices}
                            />
                        }
                    />
                    <YAxis hide />
                    {!hidePrices && (
                        <ChartTooltip
                            cursor={{ fill: 'var(--color-muted)', opacity: 0.5 }}
                            content={<ChartTooltipContent />}
                        />
                    )}
                    {series.map(({ key, color }) => (
                        <Bar
                            key={key}
                            dataKey={key}
                            name={key}
                            stackId="purchases"
                            fill={color}
                            isAnimationActive={false}
                        />
                    ))}
                </BarChart>
            </ChartContainer>
        </figure>
    )
}
