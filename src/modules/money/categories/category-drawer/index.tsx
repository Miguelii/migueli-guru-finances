'use client'

import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { CheckIcon, Loader2Icon } from 'lucide-react'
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
import { CATEGORY_COLOR_KEYS, CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { trpcClient } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import {
    CATEGORY_KIND_LABEL,
    CATEGORY_NAME_MAX_LENGTH,
} from '@/modules/money/categories/categories.constants'
import {
    getCategoryFormValues,
    type CategoryFormValues,
} from '@/modules/money/categories/category-drawer/category-drawer.helpers'
import { type CategoryWithUsage, CategoryKind } from '@/types/Money'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    // `null` creates a category
    category: CategoryWithUsage | null
}

const KIND_ITEMS = Object.values(CategoryKind).map((kind) => ({
    value: kind,
    label: CATEGORY_KIND_LABEL[kind],
}))

export function CategoryDrawer({ open, onOpenChange, category }: Props) {
    const router = useRouter()
    const isEdit = category !== null
    const form = useForm<CategoryFormValues>({ defaultValues: getCategoryFormValues(category) })

    useEffect(() => {
        if (open) form.reset(getCategoryFormValues(category))
    }, [open, category, form])

    function onSuccess() {
        toast.success(isEdit ? 'Category updated successfully!' : 'Category added successfully!')
        onOpenChange(false)
        router.refresh()
    }

    function onError(error: { message: string; data?: { code?: string } | null }) {
        if (error.data?.code === 'CONFLICT') {
            form.setError('name', { message: 'You already have a category with this name' })
            return
        }

        toast.error(`An error occurred: ${error.message}`)
    }

    const createCategory = trpcClient.money.createCategory.useMutation({ onSuccess, onError })
    const updateCategory = trpcClient.money.updateCategory.useMutation({ onSuccess, onError })
    const isPending = createCategory.isPending || updateCategory.isPending

    function onSubmit(values: CategoryFormValues) {
        const name = values.name.trim()

        if (category) updateCategory.mutate({ id: category.id, name, color: values.color })
        else createCategory.mutate({ name, color: values.color, kind: values.kind })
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
                        title={isEdit ? 'Edit category' : 'Add category'}
                        description="Categories sort your movements and your planned expenses."
                        closeLabel="Close category drawer"
                        closeDisabled={isPending}
                        onDismiss={() => onOpenChange(false)}
                        primaryAction={
                            <Button type="submit" disabled={isPending} className="cursor-pointer">
                                {isPending ? (
                                    <span className="flex items-center gap-2">
                                        <Loader2Icon className="size-4 animate-spin" />
                                        Saving...
                                    </span>
                                ) : isEdit ? (
                                    'Save changes'
                                ) : (
                                    'Add category'
                                )}
                            </Button>
                        }
                    >
                        <Controller
                            name="name"
                            control={form.control}
                            rules={{
                                validate: (value) =>
                                    value.trim() !== '' || 'Give the category a name, e.g. Gym',
                            }}
                            render={({ field, fieldState }) => (
                                <Field data-invalid={fieldState.invalid}>
                                    <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                                    <Input
                                        {...field}
                                        id={field.name}
                                        autoComplete="off"
                                        maxLength={CATEGORY_NAME_MAX_LENGTH}
                                        placeholder="e.g. Gym"
                                        className="h-11 md:h-9"
                                        aria-invalid={fieldState.invalid}
                                    />
                                    <FieldError>{fieldState.error?.message}</FieldError>
                                </Field>
                            )}
                        />

                        <Controller
                            name="kind"
                            control={form.control}
                            render={({ field }) => (
                                <Field>
                                    <FieldLabel htmlFor={field.name}>Type</FieldLabel>
                                    <Select
                                        value={field.value}
                                        onValueChange={(value) => {
                                            if (value) field.onChange(value)
                                        }}
                                        items={KIND_ITEMS}
                                        disabled={isEdit}
                                    >
                                        <SelectTrigger
                                            id={field.name}
                                            className="h-11 w-full cursor-pointer md:h-9"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {KIND_ITEMS.map((item) => (
                                                <SelectItem key={item.value} value={item.value}>
                                                    {item.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FieldDescription>
                                        {isEdit
                                            ? 'The type cannot change after the category is created.'
                                            : 'Spending counts as money out, income as money in.'}
                                    </FieldDescription>
                                </Field>
                            )}
                        />

                        <Controller
                            name="color"
                            control={form.control}
                            render={({ field }) => (
                                <Field>
                                    <FieldLabel id="category-color-label">Color</FieldLabel>
                                    <div
                                        role="radiogroup"
                                        aria-labelledby="category-color-label"
                                        className="grid grid-cols-8 gap-2"
                                    >
                                        {CATEGORY_COLOR_KEYS.map((color) => {
                                            const isSelected = field.value === color

                                            return (
                                                <button
                                                    key={color}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={isSelected}
                                                    aria-label={color.replace('-', ' ')}
                                                    onClick={() => field.onChange(color)}
                                                    className={cn(
                                                        'flex size-9 cursor-pointer items-center justify-center rounded-full text-white ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:size-7',
                                                        CATEGORY_COLOR_META[color].swatchClassName,
                                                        { 'ring-2 ring-foreground': isSelected }
                                                    )}
                                                >
                                                    {isSelected && <CheckIcon className="size-4" />}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </Field>
                            )}
                        />
                    </DrawerFormLayout>
                </form>
            </DrawerContent>
        </Drawer>
    )
}
