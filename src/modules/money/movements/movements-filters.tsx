'use client'

import { SearchIcon } from 'lucide-react'
import { useQueryState } from 'nuqs'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import {
    ALL_MOVEMENT_CATEGORIES,
    MOVEMENT_DIRECTIONS,
    NO_MOVEMENT_CATEGORY,
} from '@/lib/constants/money'
import {
    movementsCategoryParser,
    movementsDirectionParser,
    movementsSearchParser,
    paramsUrlKeys,
} from '@/lib/core/searchParams'
import { cn } from '@/lib/utils'
import {
    DIRECTION_LABEL,
    MOVEMENT_SEARCH_PLACEHOLDER,
    UNCATEGORIZED_LABEL,
} from '@/modules/money/movements/movements.constants'
import type { Category } from '@/types/Money'

type Props = {
    categories: Category[]
}

// Client-only filters: they live in the URL (shallow) and never refetch the month
export function MovementsFilters({ categories }: Props) {
    const [categoryId, setCategoryId] = useQueryState(
        paramsUrlKeys.movements_category!,
        movementsCategoryParser.withOptions({ shallow: true })
    )
    const [direction, setDirection] = useQueryState(
        paramsUrlKeys.movements_direction!,
        movementsDirectionParser.withOptions({ shallow: true })
    )
    const [search, setSearch] = useQueryState(
        paramsUrlKeys.movements_search!,
        movementsSearchParser.withOptions({ shallow: true })
    )

    const categoryItems = [
        { value: ALL_MOVEMENT_CATEGORIES, label: 'All categories' },
        { value: NO_MOVEMENT_CATEGORY, label: UNCATEGORIZED_LABEL },
        ...categories.map(({ id, name }) => ({ value: id, label: name })),
    ]

    return (
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative md:w-72">
                <SearchIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                    type="search"
                    value={search}
                    onChange={(event) => void setSearch(event.target.value || null)}
                    placeholder={MOVEMENT_SEARCH_PLACEHOLDER}
                    aria-label={MOVEMENT_SEARCH_PLACEHOLDER}
                    autoComplete="off"
                    className="h-11 pl-9 md:h-9"
                />
            </div>
            <Select
                value={categoryId}
                onValueChange={(value) => {
                    if (value) void setCategoryId(value)
                }}
                items={categoryItems}
            >
                <SelectTrigger
                    aria-label="Category"
                    className="h-11 w-full cursor-pointer md:h-9 md:w-52"
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {categoryItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <div
                role="group"
                aria-label="Direction"
                className="flex gap-1 rounded-lg bg-muted p-[3px]"
            >
                {MOVEMENT_DIRECTIONS.map((value) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={direction === value}
                        onClick={() => void setDirection(value)}
                        className={cn(
                            'h-10 flex-1 cursor-pointer rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground md:h-7 md:flex-none',
                            { 'bg-background text-foreground shadow-sm': direction === value }
                        )}
                    >
                        {DIRECTION_LABEL[value]}
                    </button>
                ))}
            </div>
        </div>
    )
}
