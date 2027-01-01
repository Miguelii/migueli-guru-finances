import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { getYearLabel } from '@/modules/year-review/year-review.helpers'
import type { YearReview } from '@/types/YearReview'

type Props = {
    // One review per year, newest first
    reviews: YearReview[]
    year: number
    onYearChange: (year: number) => void
}

export function YearPicker({ reviews, year, onYearChange }: Props) {
    const items = reviews.map((review) => ({
        value: String(review.year),
        label: getYearLabel(review),
    }))
    const index = reviews.findIndex((review) => review.year === year)
    // The list is newest first: the previous year sits further down
    const previous = reviews[index + 1]?.year
    const next = index > 0 ? reviews[index - 1]?.year : undefined

    return (
        <div className="flex items-center gap-1 self-end">
            <Button
                variant="outline"
                size="icon"
                aria-label="Previous year"
                disabled={previous === undefined}
                onClick={() => previous !== undefined && onYearChange(previous)}
                className="size-10 cursor-pointer md:size-8"
            >
                <ChevronLeftIcon />
            </Button>
            <Select
                value={String(year)}
                onValueChange={(value) => {
                    if (value) onYearChange(Number(value))
                }}
                items={items}
            >
                <SelectTrigger aria-label="Year" className="h-10 w-32 cursor-pointer md:h-8">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {items.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Button
                variant="outline"
                size="icon"
                aria-label="Next year"
                disabled={next === undefined}
                onClick={() => next !== undefined && onYearChange(next)}
                className="size-10 cursor-pointer md:size-8"
            >
                <ChevronRightIcon />
            </Button>
        </div>
    )
}
