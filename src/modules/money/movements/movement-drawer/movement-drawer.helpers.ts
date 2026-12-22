import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { NOT_SET_CATEGORY_VALUE } from '@/modules/money/movements/movements.constants'
import { type Category, CategoryKind, type Movement } from '@/types/Money'

export type MovementFormValues = {
    // A category id or NOT_SET_CATEGORY_VALUE
    categoryId: string
    alwaysUse: boolean
}

type CategoryItem = {
    value: string
    label: string
    swatchClassName: string
}

type CategoryItemGroup = {
    label: string
    items: CategoryItem[]
}

/**
 * Initial form: the movement's category, and the "always use" box on only while the movement
 * had no category yet (the common case of teaching the app a new merchant).
 *
 * @param movement - Movement open in the drawer.
 */
export function getMovementFormValues(movement: Movement | null): MovementFormValues {
    return {
        categoryId: movement?.categoryId ?? NOT_SET_CATEGORY_VALUE,
        alwaysUse: movement !== null && movement.categoryId === null,
    }
}

/**
 * Category choices grouped by kind (spending first), as the select shows them.
 *
 * @param categories - The user's categories.
 */
export function toCategoryItemGroups(categories: Category[]): CategoryItemGroup[] {
    const toItems = (kind: CategoryKind): CategoryItem[] =>
        categories.flatMap((category) =>
            category.kind === kind
                ? [
                      {
                          value: category.id,
                          label: category.name,
                          swatchClassName: CATEGORY_COLOR_META[category.color].swatchClassName,
                      },
                  ]
                : []
        )

    return [
        { label: 'Spending', items: toItems(CategoryKind.Expense) },
        { label: 'Income', items: toItems(CategoryKind.Income) },
    ].filter((group) => group.items.length > 0)
}

/**
 * Mutation payload: `null` clears the category, and a rule is only learned for a real category
 * of a movement that has a merchant key.
 *
 * @param movement - Movement being edited.
 * @param values - Form values.
 */
export function toUpdatePayload(movement: Movement, values: MovementFormValues) {
    const categoryId = values.categoryId === NOT_SET_CATEGORY_VALUE ? null : values.categoryId

    return {
        id: movement.id,
        categoryId,
        createRule: values.alwaysUse && categoryId !== null && movement.merchantKey !== '',
    }
}
