import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { type CategoryRule, type CategoryWithUsage, CategoryKind } from '@/types/Money'

type DeleteMessage = {
    // A category used by planned expenses cannot be deleted
    blocked: boolean
    text: string
}

export type RuleRow = CategoryRule & {
    // null when the category of the rule no longer exists
    category: CategoryWithUsage | null
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
    return `${count} ${count === 1 ? singular : plural}`
}

/**
 * Text of the delete dialog and whether the delete is allowed at all.
 *
 * @param category - Category about to be deleted, with its usage counts.
 */
export function buildDeleteMessage(category: CategoryWithUsage): DeleteMessage {
    const { name, plannedExpenseCount, movementCount, ruleCount } = category

    if (plannedExpenseCount > 0) {
        return {
            blocked: true,
            text: `"${name}" is used by ${pluralize(plannedExpenseCount, 'planned expense')}. Move them to another category in Expenses first.`,
        }
    }

    if (movementCount === 0 && ruleCount === 0) {
        return { blocked: false, text: `Delete "${name}"? Nothing uses it yet.` }
    }

    const effects = [
        movementCount > 0 ? `${pluralize(movementCount, 'movement')} become Uncategorized` : null,
        ruleCount > 0 ? `${pluralize(ruleCount, 'rule')} will be removed` : null,
    ].flatMap((effect) => (effect === null ? [] : [effect]))

    return {
        blocked: false,
        text: `Delete "${name}"? ${effects.join(' and ')}. This cannot be undone.`,
    }
}

export function groupCategoriesByKind(categories: CategoryWithUsage[]) {
    return {
        expense: categories.filter(({ kind }) => kind === CategoryKind.Expense),
        income: categories.filter(({ kind }) => kind === CategoryKind.Income),
    }
}

/**
 * Rules with their category, in the order of the categories; rules of a missing category last.
 *
 * @param rules - The user's rules.
 * @param categories - The user's categories.
 */
export function toRuleRows(rules: CategoryRule[], categories: CategoryWithUsage[]): RuleRow[] {
    const order = new Map(categories.map(({ id }, index) => [id, index]))
    const byId = new Map(categories.map((category) => [category.id, category]))

    return rules
        .map((rule): RuleRow => ({ ...rule, category: byId.get(rule.categoryId) ?? null }))
        .toSorted(
            (a, b) =>
                (order.get(a.categoryId) ?? categories.length) -
                    (order.get(b.categoryId) ?? categories.length) ||
                a.pattern.localeCompare(b.pattern)
        )
}

export function getSwatchClassName(category: CategoryWithUsage | null): string {
    return category === null
        ? 'bg-muted-foreground'
        : CATEGORY_COLOR_META[category.color].swatchClassName
}
