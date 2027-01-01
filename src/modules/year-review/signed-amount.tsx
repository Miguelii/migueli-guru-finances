import { cn } from '@/lib/utils'
import { formatSignedEur, getAmountTone } from '@/modules/year-review/year-review.helpers'

type Props = {
    value: number
    hidePrices: boolean
}

// Gain or loss in EUR: green above zero, red below, plain at zero
export function SignedAmount({ value, hidePrices }: Props) {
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
