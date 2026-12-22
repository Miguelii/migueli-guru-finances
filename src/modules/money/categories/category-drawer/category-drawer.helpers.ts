import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from '@/lib/money/category-colors'
import { type CategoryWithUsage, CategoryKind } from '@/types/Money'

export type CategoryFormValues = {
    name: string
    color: CategoryColorKey
    kind: CategoryKind
}

/**
 * Form values for a new category (first palette color) or the one being edited.
 *
 * @param category - Category to edit, `null` to create.
 */
export function getCategoryFormValues(category: CategoryWithUsage | null): CategoryFormValues {
    return {
        name: category?.name ?? '',
        color: category?.color ?? CATEGORY_COLOR_KEYS[0],
        kind: category?.kind ?? CategoryKind.Expense,
    }
}
