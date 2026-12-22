'use client'

import { useQueryState } from 'nuqs'
import { Card, CardContent } from '@/components/ui/card'
import { useHasOpened } from '@/hooks/use-has-opened'
import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import {
    moneyMovementIdParser,
    movementsCategoryParser,
    movementsDirectionParser,
    movementsSearchParser,
    paramsUrlKeys,
} from '@/lib/core/searchParams'
import { formatCurrency, formatDate } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { toDisplayCurrency } from '@/modules/emergency-fund/emergency-fund-card.helpers'
import {
    NO_MATCHING_MOVEMENTS_MESSAGE,
    NO_MOVEMENTS_MESSAGE,
    UNCATEGORIZED_LABEL,
} from '@/modules/money/movements/movements.constants'
import {
    filterMovements,
    getMovementLabel,
    groupByDay,
} from '@/modules/money/movements/movements.helpers'
import { LazyMovementDrawer } from '@/modules/money/movements/movements-list.lazy'
import type { Category, Movement } from '@/types/Money'

type Props = {
    movements: Movement[]
    categories: Category[]
    hidePrices: boolean
}

export function MovementsList({ movements, categories, hidePrices }: Props) {
    const [movementId, setMovementId] = useQueryState(
        paramsUrlKeys.money_movement_id!,
        moneyMovementIdParser.withOptions({ shallow: true })
    )
    const [categoryId] = useQueryState(
        paramsUrlKeys.movements_category!,
        movementsCategoryParser.withOptions({ shallow: true })
    )
    const [direction] = useQueryState(
        paramsUrlKeys.movements_direction!,
        movementsDirectionParser.withOptions({ shallow: true })
    )
    const [search] = useQueryState(
        paramsUrlKeys.movements_search!,
        movementsSearchParser.withOptions({ shallow: true })
    )

    const isDrawerOpen = movementId !== null
    const hasOpenedDrawer = useHasOpened(isDrawerOpen)
    const openMovement = movements.find(({ id }) => id === movementId) ?? null
    const categoryById = new Map(categories.map((category) => [category.id, category]))
    const days = groupByDay(filterMovements(movements, { categoryId, direction, search }))

    if (movements.length === 0 || days.length === 0) {
        return (
            <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    {movements.length === 0 ? NO_MOVEMENTS_MESSAGE : NO_MATCHING_MOVEMENTS_MESSAGE}
                </CardContent>
            </Card>
        )
    }

    return (
        <>
            <Card>
                <CardContent className="flex flex-col gap-5">
                    {days.map((day) => (
                        <section key={day.date} aria-label={formatDate(day.date)}>
                            <h3 className="border-b pb-2 text-xs font-semibold tracking-wide uppercase">
                                {formatDate(day.date)}
                            </h3>
                            <ul className="flex flex-col divide-y">
                                {day.movements.map((movement) => {
                                    const category =
                                        movement.categoryId === null
                                            ? undefined
                                            : categoryById.get(movement.categoryId)

                                    return (
                                        <li key={movement.id}>
                                            <button
                                                type="button"
                                                onClick={() => void setMovementId(movement.id)}
                                                className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 py-2 text-left hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                                            >
                                                <span className="flex min-w-0 flex-col gap-0.5">
                                                    <span className="truncate text-sm font-medium">
                                                        {getMovementLabel(movement)}
                                                    </span>
                                                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                        <span
                                                            aria-hidden="true"
                                                            className={cn(
                                                                'size-2 rounded-full',
                                                                category
                                                                    ? CATEGORY_COLOR_META[
                                                                          category.color
                                                                      ].swatchClassName
                                                                    : 'bg-muted-foreground/40'
                                                            )}
                                                        />
                                                        {category?.name ?? UNCATEGORIZED_LABEL}
                                                    </span>
                                                </span>
                                                <span
                                                    className={cn(
                                                        'shrink-0 text-sm font-medium tabular-nums',
                                                        {
                                                            'text-success': movement.amount > 0,
                                                            'blur-sm select-none': hidePrices,
                                                        }
                                                    )}
                                                >
                                                    {formatCurrency(
                                                        movement.amount,
                                                        toDisplayCurrency(movement.currency)
                                                    )}
                                                </span>
                                            </button>
                                        </li>
                                    )
                                })}
                            </ul>
                        </section>
                    ))}
                </CardContent>
            </Card>

            {hasOpenedDrawer && (
                <LazyMovementDrawer
                    open={isDrawerOpen && openMovement !== null}
                    onOpenChange={(open) => {
                        if (!open) void setMovementId(null)
                    }}
                    movement={openMovement}
                    categories={categories}
                    hidePrices={hidePrices}
                />
            )}
        </>
    )
}
