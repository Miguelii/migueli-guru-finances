import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import {
    formatSignedEur,
    formatSignedPercentage,
    getAmountTone,
} from '@/modules/year-review/year-review.helpers'

type Props = {
    value: number
    // Shown under the amount, also with the prices hidden (it reveals no amount)
    percentage?: number | null
    hidePrices: boolean
    // Amounts that depend on the year-end prices, while those are on their way
    isLoading?: boolean
}

// Gain or loss in EUR: green above zero, red below, plain at zero
export function SignedAmount({ value, percentage = null, hidePrices, isLoading = false }: Props) {
    if (isLoading) {
        return (
            <Skeleton className="inline-block h-[1em] w-20 align-middle">
                <span className="sr-only">Loading result</span>
            </Skeleton>
        )
    }

    const tone = getAmountTone(value)

    return (
        <span
            className={cn('tabular-nums', {
                'text-success': tone === 'positive',
                'text-destructive': tone === 'negative',
            })}
        >
            <span className={cn({ 'blur-sm select-none': hidePrices })}>
                {formatSignedEur(value)}
            </span>
            {percentage !== null && (
                <span className="block text-xs font-medium">
                    {formatSignedPercentage(percentage)}
                </span>
            )}
        </span>
    )
}
