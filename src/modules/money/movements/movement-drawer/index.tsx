'use client'

import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Loader2Icon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import { DrawerFormLayout } from '@/components/ui/drawer-form-layout'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/lib/portfolio/formaters'
import { trpcClient } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { toDisplayCurrency } from '@/modules/emergency-fund/emergency-fund-card.helpers'
import {
    NOT_SET_CATEGORY_VALUE,
    UNCATEGORIZED_LABEL,
} from '@/modules/money/movements/movements.constants'
import { getMovementLabel } from '@/modules/money/movements/movements.helpers'
import {
    getMovementFormValues,
    toCategoryItemGroups,
    toUpdatePayload,
    type MovementFormValues,
} from '@/modules/money/movements/movement-drawer/movement-drawer.helpers'
import type { Category, Movement } from '@/types/Money'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    movement: Movement | null
    categories: Category[]
    hidePrices: boolean
}

export function MovementDrawer({ open, onOpenChange, movement, categories, hidePrices }: Props) {
    const router = useRouter()
    const form = useForm<MovementFormValues>({ defaultValues: getMovementFormValues(movement) })
    const groups = toCategoryItemGroups(categories)
    const selectedCategoryId = useWatch({ control: form.control, name: 'categoryId' })
    const canLearnRule =
        movement !== null &&
        movement.merchantKey !== '' &&
        selectedCategoryId !== NOT_SET_CATEGORY_VALUE

    useEffect(() => {
        if (open) form.reset(getMovementFormValues(movement))
    }, [open, movement, form])

    const updateCategory = trpcClient.money.updateMovementCategory.useMutation({
        onSuccess: ({ updatedOthers }) => {
            toast.success(
                updatedOthers > 0
                    ? `Applied to ${updatedOthers} other ${updatedOthers === 1 ? 'movement' : 'movements'}`
                    : 'Category updated successfully!'
            )
            onOpenChange(false)
            router.refresh()
        },
        onError: (error) => toast.error(`An error occurred: ${error.message}`),
    })

    function onSubmit(values: MovementFormValues) {
        if (movement) updateCategory.mutate(toUpdatePayload(movement, values))
    }

    const items = [
        { value: NOT_SET_CATEGORY_VALUE, label: UNCATEGORIZED_LABEL },
        ...groups.flatMap((group) => group.items),
    ]

    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerContent>
                <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="flex min-h-0 flex-1 flex-col"
                    noValidate
                >
                    <DrawerFormLayout
                        title={movement ? getMovementLabel(movement) : 'Movement'}
                        description={movement ? formatDate(movement.bookingDate) : ''}
                        closeLabel="Close movement drawer"
                        closeDisabled={updateCategory.isPending}
                        onDismiss={() => onOpenChange(false)}
                        primaryAction={
                            <Button
                                type="submit"
                                disabled={updateCategory.isPending || movement === null}
                                className="cursor-pointer"
                            >
                                {updateCategory.isPending ? (
                                    <span className="flex items-center gap-2">
                                        <Loader2Icon className="size-4 animate-spin" />
                                        Saving...
                                    </span>
                                ) : (
                                    'Save'
                                )}
                            </Button>
                        }
                    >
                        {movement && (
                            <dl className="flex flex-col gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm">
                                <div className="flex justify-between gap-3">
                                    <dt className="text-muted-foreground">Amount</dt>
                                    <dd
                                        className={cn('font-medium tabular-nums', {
                                            'text-success': movement.amount > 0,
                                            'blur-sm select-none': hidePrices,
                                        })}
                                    >
                                        {formatCurrency(
                                            movement.amount,
                                            toDisplayCurrency(movement.currency)
                                        )}
                                    </dd>
                                </div>
                                {movement.description && (
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-muted-foreground">Description</dt>
                                        <dd className="min-w-0 text-right break-words">
                                            {movement.description}
                                        </dd>
                                    </div>
                                )}
                            </dl>
                        )}

                        <Controller
                            name="categoryId"
                            control={form.control}
                            render={({ field }) => (
                                <Field>
                                    <FieldLabel htmlFor={field.name}>Category</FieldLabel>
                                    <Select
                                        value={field.value}
                                        onValueChange={(value) => {
                                            if (value) field.onChange(value)
                                        }}
                                        items={items}
                                    >
                                        <SelectTrigger
                                            id={field.name}
                                            className="h-11 w-full cursor-pointer md:h-9"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={NOT_SET_CATEGORY_VALUE}>
                                                {UNCATEGORIZED_LABEL}
                                            </SelectItem>
                                            {groups.map((group) => (
                                                <SelectGroup key={group.label}>
                                                    <SelectLabel>{group.label}</SelectLabel>
                                                    {group.items.map((item) => (
                                                        <SelectItem
                                                            key={item.value}
                                                            value={item.value}
                                                        >
                                                            <span className="flex items-center gap-2">
                                                                <span
                                                                    aria-hidden="true"
                                                                    className={cn(
                                                                        'size-2.5 rounded-full',
                                                                        item.swatchClassName
                                                                    )}
                                                                />
                                                                {item.label}
                                                            </span>
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                            )}
                        />

                        {canLearnRule && (
                            <Controller
                                name="alwaysUse"
                                control={form.control}
                                render={({ field }) => (
                                    <Field>
                                        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                                            <input
                                                type="checkbox"
                                                checked={field.value}
                                                onChange={(event) =>
                                                    field.onChange(event.target.checked)
                                                }
                                                className="mt-0.5 size-4 cursor-pointer accent-primary"
                                            />
                                            <span>
                                                Always use this category for{' '}
                                                <span className="font-medium">
                                                    {movement.merchantKey}
                                                </span>
                                            </span>
                                        </label>
                                        <FieldDescription>
                                            New movements from this merchant get the category on
                                            their own, and the ones you never edited by hand are
                                            updated now.
                                        </FieldDescription>
                                    </Field>
                                )}
                            />
                        )}
                    </DrawerFormLayout>
                </form>
            </DrawerContent>
        </Drawer>
    )
}
