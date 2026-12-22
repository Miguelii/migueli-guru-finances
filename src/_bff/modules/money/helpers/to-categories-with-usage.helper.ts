import type { Category, CategoryWithUsage } from '@/types/Money'

type Usage = {
    movementCategoryIds: string[]
    ruleCategoryIds: string[]
    plannedCategoryIds: string[]
}

function countById(ids: string[]): Map<string, number> {
    const counts = new Map<string, number>()

    for (const id of ids) {
        counts.set(id, (counts.get(id) ?? 0) + 1)
    }

    return counts
}

/**
 * Adds how many movements, rules and planned expenses use each category (shown before a
 * delete, and used to block deleting a category that planned expenses still use).
 *
 * @param categories - The user's categories
 * @param usage - Category ids of every movement, rule and planned expense
 */
export function toCategoriesWithUsage(categories: Category[], usage: Usage): CategoryWithUsage[] {
    const movements = countById(usage.movementCategoryIds)
    const rules = countById(usage.ruleCategoryIds)
    const planned = countById(usage.plannedCategoryIds)

    return categories.map((category) => ({
        ...category,
        movementCount: movements.get(category.id) ?? 0,
        ruleCount: rules.get(category.id) ?? 0,
        plannedExpenseCount: planned.get(category.id) ?? 0,
    }))
}
