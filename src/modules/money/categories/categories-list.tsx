'use client'

import { useState } from 'react'
import { PencilIcon, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card'
import { useHasOpened } from '@/hooks/use-has-opened'
import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { cn } from '@/lib/utils'
import {
    CATEGORIES_EMPTY_MESSAGE,
    CATEGORY_KIND_LABEL,
} from '@/modules/money/categories/categories.constants'
import { groupCategoriesByKind } from '@/modules/money/categories/categories.helpers'
import { LazyCategoryDrawer } from '@/modules/money/categories/categories-list.lazy'
import { DeleteCategoryDialog } from '@/modules/money/categories/delete-category-dialog'
import { type CategoryWithUsage, CategoryKind } from '@/types/Money'

type Props = {
    categories: CategoryWithUsage[]
}

export function CategoriesList({ categories }: Props) {
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [editing, setEditing] = useState<CategoryWithUsage | null>(null)
    const [deleting, setDeleting] = useState<CategoryWithUsage | null>(null)
    const hasOpenedDrawer = useHasOpened(isDrawerOpen)

    const groups = groupCategoriesByKind(categories)
    const sections = [
        { kind: CategoryKind.Expense, items: groups.expense },
        { kind: CategoryKind.Income, items: groups.income },
    ]

    function openDrawer(category: CategoryWithUsage | null) {
        setEditing(category)
        setIsDrawerOpen(true)
    }

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>Categories</CardTitle>
                    <CardDescription>
                        They sort your movements and your planned expenses.
                    </CardDescription>
                    <CardAction>
                        <Button
                            size="sm"
                            onClick={() => openDrawer(null)}
                            className="h-9 cursor-pointer gap-1 px-3 md:h-8"
                        >
                            <Plus className="size-4" />
                            Add category
                        </Button>
                    </CardAction>
                </CardHeader>
                <CardContent className="flex flex-col gap-6">
                    {categories.length === 0 && (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                            {CATEGORIES_EMPTY_MESSAGE}
                        </p>
                    )}

                    {sections.map(({ kind, items }) =>
                        items.length === 0 ? null : (
                            <section key={kind} aria-label={CATEGORY_KIND_LABEL[kind]}>
                                <h3 className="border-b pb-2 text-xs font-semibold tracking-wide uppercase">
                                    {CATEGORY_KIND_LABEL[kind]}
                                </h3>
                                <ul className="flex flex-col divide-y">
                                    {items.map((category) => (
                                        <li
                                            key={category.id}
                                            className="flex min-h-12 items-center justify-between gap-3 py-1.5"
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'size-2.5 shrink-0 rounded-full',
                                                        CATEGORY_COLOR_META[category.color]
                                                            .swatchClassName
                                                    )}
                                                />
                                                <span className="truncate text-sm">
                                                    {category.name}
                                                </span>
                                            </span>
                                            <span className="flex shrink-0 items-center gap-1">
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {category.movementCount}{' '}
                                                    {category.movementCount === 1
                                                        ? 'movement'
                                                        : 'movements'}
                                                </span>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={`Edit ${category.name}`}
                                                    onClick={() => openDrawer(category)}
                                                    className="size-10 cursor-pointer text-muted-foreground md:size-8"
                                                >
                                                    <PencilIcon />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={`Delete ${category.name}`}
                                                    onClick={() => setDeleting(category)}
                                                    className="size-10 cursor-pointer text-muted-foreground hover:text-destructive md:size-8"
                                                >
                                                    <Trash2 />
                                                </Button>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )
                    )}
                </CardContent>
            </Card>

            {hasOpenedDrawer && (
                <LazyCategoryDrawer
                    open={isDrawerOpen}
                    onOpenChange={setIsDrawerOpen}
                    category={editing}
                />
            )}

            <DeleteCategoryDialog
                open={deleting !== null}
                onOpenChange={(open) => {
                    if (!open) setDeleting(null)
                }}
                category={deleting}
            />
        </>
    )
}
