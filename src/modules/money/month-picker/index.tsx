'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useQueryState } from 'nuqs'
import { Button } from '@/components/ui/button'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { moneyMonthParser, paramsUrlKeys } from '@/lib/core/searchParams'
import { formatMonthLong } from '@/lib/portfolio/formaters'

type Props = {
    // Months to choose from, newest first
    months: string[]
    value: string
}

// Writes `money_month` (a server-side param: the page refetches the month)
export function MonthPicker({ months, value }: Props) {
    const [, setMonth] = useQueryState(paramsUrlKeys.money_month!, moneyMonthParser)
    const items = months.map((month) => ({ value: month, label: formatMonthLong(month) }))
    const index = months.indexOf(value)
    // The list is newest first: the previous month sits further down
    const previous = months[index + 1]
    const next = index > 0 ? months[index - 1] : undefined

    return (
        <div className="flex items-center gap-1">
            <Button
                variant="outline"
                size="icon"
                aria-label="Previous month"
                disabled={previous === undefined}
                onClick={() => previous && void setMonth(previous)}
                className="size-10 cursor-pointer md:size-8"
            >
                <ChevronLeftIcon />
            </Button>
            <Select
                value={value}
                onValueChange={(month) => {
                    if (month) void setMonth(month)
                }}
                items={items}
            >
                <SelectTrigger
                    aria-label="Month"
                    className="h-10 w-44 cursor-pointer capitalize md:h-8"
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {items.map((item) => (
                        <SelectItem key={item.value} value={item.value} className="capitalize">
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Button
                variant="outline"
                size="icon"
                aria-label="Next month"
                disabled={next === undefined}
                onClick={() => next && void setMonth(next)}
                className="size-10 cursor-pointer md:size-8"
            >
                <ChevronRightIcon />
            </Button>
        </div>
    )
}
