import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { parseDecimalInput } from '@/lib/utils'
import { type Category, CategoryKind } from '@/types/Money'

export type ExpenseFormValues = {
    name: string
    categoryId: string
    amount: string
}

/**
 * Select items for the category field: only expense categories (planned expenses cannot use
 * an income category), with the swatch class of their color.
 *
 * @param categories - The user's categories.
 */
export function toCategoryItems(categories: Category[]) {
    return categories.flatMap(({ id, name, color, kind }) =>
        kind === CategoryKind.Expense
            ? [
                  {
                      value: id,
                      label: name,
                      swatchClassName: CATEGORY_COLOR_META[color].swatchClassName,
                  },
              ]
            : []
    )
}

/**
 * Converts the form strings into the `settings.addExpense` payload, or `null` when the
 * category is missing or the amount is missing, invalid or zero.
 *
 * @param values - Current form values.
 */
export function toExpensePayload(values: ExpenseFormValues) {
    const amountEur = parseDecimalInput(values.amount)
    if (values.categoryId === '' || amountEur === null || amountEur <= 0) return null

    return { name: values.name.trim(), categoryId: values.categoryId, amountEur }
}
