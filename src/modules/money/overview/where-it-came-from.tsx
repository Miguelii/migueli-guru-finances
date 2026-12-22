import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { Currency } from '@/types/core/Currency'
import { NO_INCOME_MESSAGE } from '@/modules/money/overview/overview.constants'
import { toShare, type ChartSlice } from '@/modules/money/overview/overview.helpers'

type Props = {
    slices: ChartSlice[]
    hidePrices: boolean
}

export function WhereItCameFrom({ slices, hidePrices }: Props) {
    const total = slices.reduce((sum, slice) => sum + slice.value, 0)

    return (
        <Card>
            <CardHeader>
                <CardTitle>Where it came from</CardTitle>
                <CardDescription>Money in by category.</CardDescription>
            </CardHeader>
            <CardContent>
                {slices.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        {NO_INCOME_MESSAGE}
                    </p>
                ) : (
                    <ul className="flex flex-col divide-y">
                        {slices.map((slice) => (
                            <li key={slice.name} className="flex flex-col gap-1.5 py-2.5 text-sm">
                                <span className="flex items-center justify-between gap-3">
                                    <span className="flex min-w-0 items-center gap-2">
                                        <span
                                            aria-hidden="true"
                                            className="size-2.5 shrink-0 rounded-full"
                                            style={{ backgroundColor: slice.color }}
                                        />
                                        <span className="truncate">{slice.name}</span>
                                    </span>
                                    <span
                                        className={cn('font-medium tabular-nums', {
                                            'blur-sm select-none': hidePrices,
                                        })}
                                    >
                                        {formatCurrency(slice.value, Currency.EUR)}
                                    </span>
                                </span>
                                <span className="h-1 overflow-hidden bg-muted">
                                    <span
                                        className="block h-full"
                                        style={{
                                            width: `${toShare(slice.value, total)}%`,
                                            backgroundColor: slice.color,
                                        }}
                                    />
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    )
}
