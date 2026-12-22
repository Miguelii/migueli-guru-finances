'use client'

import { useState } from 'react'
import { Loader2Icon, PencilIcon, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useHasOpened } from '@/hooks/use-has-opened'
import { trpcClient } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { RULES_EMPTY_MESSAGE } from '@/modules/money/categories/categories.constants'
import {
    getSwatchClassName,
    toRuleRows,
    type RuleRow,
} from '@/modules/money/categories/categories.helpers'
import { LazyRuleDrawer } from '@/modules/money/categories/rules-list.lazy'
import type { CategoryRule, CategoryWithUsage } from '@/types/Money'

type Props = {
    rules: CategoryRule[]
    categories: CategoryWithUsage[]
}

export function RulesList({ rules, categories }: Props) {
    const router = useRouter()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [editing, setEditing] = useState<RuleRow | null>(null)
    const hasOpenedDrawer = useHasOpened(isDrawerOpen)
    const rows = toRuleRows(rules, categories)

    const deleteRule = trpcClient.money.deleteRule.useMutation({
        onSuccess: ({ updated }) => {
            toast.success(
                updated > 0
                    ? `Rule deleted, ${updated} ${updated === 1 ? 'movement' : 'movements'} recategorized`
                    : 'Rule deleted successfully!'
            )
            router.refresh()
        },
        onError: (error) => toast.error(`An error occurred: ${error.message}`),
    })

    function openDrawer(rule: RuleRow) {
        setEditing(rule)
        setIsDrawerOpen(true)
    }

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>Rules</CardTitle>
                    <CardDescription>
                        New movements from a matching merchant get the category on their own.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {rows.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                            {RULES_EMPTY_MESSAGE}
                        </p>
                    ) : (
                        <ul className="flex flex-col divide-y">
                            {rows.map((rule) => {
                                const isDeleting =
                                    deleteRule.isPending && deleteRule.variables?.id === rule.id

                                return (
                                    <li
                                        key={rule.id}
                                        className="flex min-h-12 items-center justify-between gap-3 py-1.5"
                                    >
                                        <span className="flex min-w-0 items-center gap-2 text-sm">
                                            <span className="truncate font-medium">
                                                {rule.pattern}
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className="text-muted-foreground"
                                            >
                                                →
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    'size-2.5 shrink-0 rounded-full',
                                                    getSwatchClassName(rule.category)
                                                )}
                                            />
                                            <span className="truncate text-muted-foreground">
                                                {rule.category?.name ?? 'Missing category'}
                                            </span>
                                        </span>
                                        <span className="flex shrink-0 items-center gap-1">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Edit rule ${rule.pattern}`}
                                                onClick={() => openDrawer(rule)}
                                                className="size-10 cursor-pointer text-muted-foreground md:size-8"
                                            >
                                                <PencilIcon />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Delete rule ${rule.pattern}`}
                                                disabled={isDeleting}
                                                onClick={() => deleteRule.mutate({ id: rule.id })}
                                                className="size-10 cursor-pointer text-muted-foreground hover:text-destructive md:size-8"
                                            >
                                                {isDeleting ? (
                                                    <Loader2Icon className="animate-spin" />
                                                ) : (
                                                    <Trash2 />
                                                )}
                                            </Button>
                                        </span>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </CardContent>
            </Card>

            {hasOpenedDrawer && (
                <LazyRuleDrawer
                    open={isDrawerOpen}
                    onOpenChange={setIsDrawerOpen}
                    rule={editing}
                    categories={categories}
                />
            )}
        </>
    )
}
