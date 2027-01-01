import { Button } from '@/components/ui/button'

type Props = {
    onRetry: () => void
}

export function MissingPricesNotice({ onRetry }: Props) {
    return (
        <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-sm"
        >
            <p>
                Some 31 December prices did not load. The results marked as Estimated use the last
                known price.
            </p>
            <Button variant="outline" size="sm" onClick={onRetry} className="cursor-pointer">
                Try again
            </Button>
        </div>
    )
}
