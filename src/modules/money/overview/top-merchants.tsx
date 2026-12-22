import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { Currency } from '@/types/core/Currency'
import { NO_MERCHANTS_MESSAGE } from '@/modules/money/overview/overview.constants'
import type { MerchantTotal } from '@/types/Money'

type Props = {
    merchants: MerchantTotal[]
    hidePrices: boolean
}

export function TopMerchants({ merchants, hidePrices }: Props) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Top merchants</CardTitle>
                <CardDescription>Where you spent the most this month.</CardDescription>
            </CardHeader>
            <CardContent>
                {merchants.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        {NO_MERCHANTS_MESSAGE}
                    </p>
                ) : (
                    <ol className="flex flex-col divide-y">
                        {merchants.map((merchant, index) => (
                            <li
                                key={merchant.merchantKey || merchant.label}
                                className="flex items-center justify-between gap-3 py-2.5 text-sm"
                            >
                                <span className="flex min-w-0 items-center gap-3">
                                    <span className="w-4 text-xs text-muted-foreground tabular-nums">
                                        {index + 1}
                                    </span>
                                    <span className="truncate">{merchant.label}</span>
                                </span>
                                <span
                                    className={cn('shrink-0 font-medium tabular-nums', {
                                        'blur-sm select-none': hidePrices,
                                    })}
                                >
                                    {formatCurrency(merchant.total, Currency.EUR)}
                                </span>
                            </li>
                        ))}
                    </ol>
                )}
            </CardContent>
        </Card>
    )
}
