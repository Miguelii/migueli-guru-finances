'use client'

import { Cell, Pie, PieChart } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer } from '@/components/ui/chart'
import { formatCurrency } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { Currency } from '@/types/core/Currency'
import { NO_SPENDING_MESSAGE } from '@/modules/money/overview/overview.constants'
import { toShare, type ChartSlice } from '@/modules/money/overview/overview.helpers'

type Props = {
    slices: ChartSlice[]
    hidePrices: boolean
}

export function WhereItWentChart({ slices, hidePrices }: Props) {
    const total = slices.reduce((sum, slice) => sum + slice.value, 0)
    const config = Object.fromEntries(slices.map((slice) => [slice.name, { color: slice.color }]))

    return (
        <Card>
            <CardHeader>
                <CardTitle>Where it went</CardTitle>
                <CardDescription>Money out by category.</CardDescription>
            </CardHeader>
            <CardContent>
                {slices.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        {NO_SPENDING_MESSAGE}
                    </p>
                ) : (
                    <div className="grid items-center gap-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
                        <figure>
                            <figcaption className="sr-only">
                                Spending by category:{' '}
                                {slices
                                    .map(
                                        (slice) =>
                                            `${slice.name} ${Math.round(toShare(slice.value, total))}%`
                                    )
                                    .join(', ')}
                            </figcaption>
                            <ChartContainer
                                config={config}
                                className="mx-auto aspect-square h-48 w-48"
                            >
                                <PieChart>
                                    <Pie
                                        data={slices}
                                        dataKey="value"
                                        nameKey="name"
                                        innerRadius="62%"
                                        outerRadius="100%"
                                        strokeWidth={2}
                                        isAnimationActive={false}
                                    >
                                        {slices.map((slice) => (
                                            <Cell key={slice.name} fill={slice.color} />
                                        ))}
                                    </Pie>
                                </PieChart>
                            </ChartContainer>
                        </figure>
                        <ul className="flex min-w-0 flex-col divide-y">
                            {slices.map((slice) => (
                                <li
                                    key={slice.name}
                                    className="flex items-center justify-between gap-3 py-2 text-sm"
                                >
                                    <span className="flex min-w-0 items-center gap-2">
                                        <span
                                            aria-hidden="true"
                                            className="size-2.5 shrink-0 rounded-full"
                                            style={{ backgroundColor: slice.color }}
                                        />
                                        <span className="truncate">{slice.name}</span>
                                    </span>
                                    <span className="flex shrink-0 items-baseline gap-2">
                                        <span
                                            className={cn('font-medium tabular-nums', {
                                                'blur-sm select-none': hidePrices,
                                            })}
                                        >
                                            {formatCurrency(slice.value, Currency.EUR)}
                                        </span>
                                        <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                                            {toShare(slice.value, total).toFixed(1)}%
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
