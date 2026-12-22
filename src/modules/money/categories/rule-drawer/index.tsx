'use client'

import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Loader2Icon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import { DrawerFormLayout } from '@/components/ui/drawer-form-layout'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { trpcClient } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { RULE_PATTERN_MAX_LENGTH } from '@/modules/money/categories/categories.constants'
import type { RuleRow } from '@/modules/money/categories/categories.helpers'
import {
    getRuleFormValues,
    type RuleFormValues,
} from '@/modules/money/categories/rule-drawer/rule-drawer.helpers'
import type { CategoryWithUsage } from '@/types/Money'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    rule: RuleRow | null
    categories: CategoryWithUsage[]
}

export function RuleDrawer({ open, onOpenChange, rule, categories }: Props) {
    const router = useRouter()
    const form = useForm<RuleFormValues>({ defaultValues: getRuleFormValues(rule) })
    const categoryItems = categories.map(({ id, name, color }) => ({
        value: id,
        label: name,
        swatchClassName: CATEGORY_COLOR_META[color].swatchClassName,
    }))

    useEffect(() => {
        if (open) form.reset(getRuleFormValues(rule))
    }, [open, rule, form])

    const updateRule = trpcClient.money.updateRule.useMutation({
        onSuccess: ({ updated }) => {
            toast.success(
                updated > 0
                    ? `Rule updated, ${updated} ${updated === 1 ? 'movement' : 'movements'} recategorized`
                    : 'Rule updated successfully!'
            )
            onOpenChange(false)
            router.refresh()
        },
        onError: (error) => {
            if (error.data?.code === 'CONFLICT') {
                form.setError('pattern', { message: 'You already have a rule for this text' })
                return
            }

            toast.error(`An error occurred: ${error.message}`)
        },
    })

    function onSubmit(values: RuleFormValues) {
        if (rule) {
            updateRule.mutate({
                id: rule.id,
                pattern: values.pattern.trim(),
                categoryId: values.categoryId,
            })
        }
    }

    return (
        <Drawer open={open} onOpenChange={onOpenChange}>
            <DrawerContent>
                <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="flex min-h-0 flex-1 flex-col"
                    noValidate
                >
                    <DrawerFormLayout
                        title="Edit rule"
                        description="Movements whose merchant contains the text get this category."
                        closeLabel="Close rule drawer"
                        closeDisabled={updateRule.isPending}
                        onDismiss={() => onOpenChange(false)}
                        primaryAction={
                            <Button
                                type="submit"
                                disabled={updateRule.isPending}
                                className="cursor-pointer"
                            >
                                {updateRule.isPending ? (
                                    <span className="flex items-center gap-2">
                                        <Loader2Icon className="size-4 animate-spin" />
                                        Saving...
                                    </span>
                                ) : (
                                    'Save changes'
                                )}
                            </Button>
                        }
                    >
                        <Controller
                            name="pattern"
                            control={form.control}
                            rules={{
                                validate: (value) =>
                                    value.trim() !== '' || 'Enter the text to look for',
                            }}
                            render={({ field, fieldState }) => (
                                <Field data-invalid={fieldState.invalid}>
                                    <FieldLabel htmlFor={field.name}>Merchant contains</FieldLabel>
                                    <Input
                                        {...field}
                                        id={field.name}
                                        autoComplete="off"
                                        maxLength={RULE_PATTERN_MAX_LENGTH}
                                        placeholder="e.g. continente"
                                        className="h-11 md:h-9"
                                        aria-invalid={fieldState.invalid}
                                    />
                                    {fieldState.invalid ? (
                                        <FieldError>{fieldState.error?.message}</FieldError>
                                    ) : (
                                        <FieldDescription>
                                            Lowercase, without accents or numbers. The longest
                                            matching text wins.
                                        </FieldDescription>
                                    )}
                                </Field>
                            )}
                        />

                        <Controller
                            name="categoryId"
                            control={form.control}
                            rules={{ validate: (value) => value !== '' || 'Pick a category' }}
                            render={({ field, fieldState }) => (
                                <Field data-invalid={fieldState.invalid}>
                                    <FieldLabel htmlFor={field.name}>Category</FieldLabel>
                                    <Select
                                        value={field.value}
                                        onValueChange={(value) => {
                                            if (value) field.onChange(value)
                                        }}
                                        items={categoryItems}
                                    >
                                        <SelectTrigger
                                            id={field.name}
                                            className="h-11 w-full cursor-pointer md:h-9"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {categoryItems.map((item) => (
                                                <SelectItem key={item.value} value={item.value}>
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
                                        </SelectContent>
                                    </Select>
                                    <FieldError>{fieldState.error?.message}</FieldError>
                                </Field>
                            )}
                        />
                    </DrawerFormLayout>
                </form>
            </DrawerContent>
        </Drawer>
    )
}
