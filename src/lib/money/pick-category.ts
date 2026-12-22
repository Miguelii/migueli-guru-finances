import { type CategoryRule, CategorySource, type Movement } from '@/types/Money'

type RuleLike = Pick<CategoryRule, 'pattern' | 'categoryId'>

type RecomputeInput = Pick<Movement, 'id' | 'merchantKey' | 'categoryId' | 'categorySource'>

type RecomputeResult = {
    id: string
    categoryId: string | null
    categorySource: CategorySource | null
}

/**
 * Category of the rule whose pattern the merchant key contains. The longest pattern wins and
 * empty patterns never match (they would match every movement).
 *
 * @param merchantKey - Normalized merchant (see `toMerchantKey`)
 * @param rules - The user's rules
 */
export function pickCategory(merchantKey: string, rules: RuleLike[]): string | null {
    const matching = rules.filter(
        (rule) => rule.pattern !== '' && merchantKey.includes(rule.pattern)
    )

    const longest = matching.reduce<RuleLike | null>(
        (best, rule) => (!best || rule.pattern.length > best.pattern.length ? rule : best),
        null
    )

    return longest?.categoryId ?? null
}

/**
 * Re-categorizes every non-manual movement against the full rule set and returns only the
 * movements whose category or source changes. Manual categories are never touched.
 *
 * @param movements - The user's movements
 * @param rules - The user's rules
 */
export function recomputeCategories(
    movements: RecomputeInput[],
    rules: RuleLike[]
): RecomputeResult[] {
    return movements.flatMap((movement) => {
        if (movement.categorySource === CategorySource.Manual) return []

        const categoryId = pickCategory(movement.merchantKey, rules)
        const categorySource = categoryId === null ? null : CategorySource.Rule

        if (categoryId === movement.categoryId && categorySource === movement.categorySource) {
            return []
        }

        return [{ id: movement.id, categoryId, categorySource }]
    })
}
