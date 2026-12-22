import { z } from 'zod'
import { categoryColorKeySchema } from '@/lib/money/category-colors'
import { CategoryKind } from '@/types/Money'

export const createCategorySchema = z.object({
    name: z.string().trim().min(1).max(40),
    color: categoryColorKeySchema,
    kind: z.enum(CategoryKind),
})

// The kind is fixed at creation
export const updateCategorySchema = z.object({
    id: z.uuid(),
    name: z.string().trim().min(1).max(40),
    color: categoryColorKeySchema,
})

export const deleteCategorySchema = z.object({ id: z.uuid() })

export const monthInputSchema = z.object({
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/u),
})

export const updateMovementCategorySchema = z.object({
    id: z.uuid(),
    categoryId: z.uuid().nullable(),
    createRule: z.boolean(),
})

export const updateRuleSchema = z.object({
    id: z.uuid(),
    pattern: z.string().trim().min(1).max(80),
    categoryId: z.uuid(),
})

export const deleteRuleSchema = z.object({ id: z.uuid() })

// The planned expenses live in `user_settings.monthly_expenses`; only the fields used here are read.
// The JSON column is not enforced by the database: invalid items are dropped, not fatal
export const plannedExpensesSchema = z
    .array(z.object({ name: z.string(), categoryId: z.string().optional() }).nullable().catch(null))
    .catch([])
    .transform((items) => items.filter((item) => item !== null))

export type CreateCategoryProps = z.infer<typeof createCategorySchema>
export type UpdateCategoryProps = z.infer<typeof updateCategorySchema>
export type UpdateMovementCategoryProps = z.infer<typeof updateMovementCategorySchema>
export type UpdateRuleProps = z.infer<typeof updateRuleSchema>
