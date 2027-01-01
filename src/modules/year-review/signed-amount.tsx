import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { formatSignedEur, getAmountTone } from '@/modules/year-review/year-review.helpers'

type Props = {
    value: number
    hidePrices: boolean
    // Amounts that depend on the year-end prices, while those are on their way
    isLoading?: boolean
}

// Gain or loss in EUR: green above zero, red below, plain at zero
export function SignedAmount({ value, hidePrices, isLoading = false }: Props) {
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
                'blur-sm select-none': hidePrices,
            })}
        >
            {formatSignedEur(value)}
        </span>
    )
}
