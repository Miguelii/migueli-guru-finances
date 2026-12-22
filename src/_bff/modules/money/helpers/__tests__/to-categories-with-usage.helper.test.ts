import { describe, expect, it } from 'vitest'
import { toCategoriesWithUsage } from '@/_bff/modules/money/helpers/to-categories-with-usage.helper'
import { type Category, CategoryKind } from '@/types/Money'

const category = (id: string): Category => ({
    id,
    name: id,
    color: 'category-1',
    kind: CategoryKind.Expense,
})

describe('toCategoriesWithUsage', () => {
    it('counts movements, rules and planned expenses per category', () => {
        const result = toCategoriesWithUsage([category('a'), category('b'), category('c')], {
            movementCategoryIds: ['a', 'a', 'b'],
            ruleCategoryIds: ['a'],
            plannedCategoryIds: ['b'],
        })

        expect(
            result.map(({ id, movementCount, ruleCount, plannedExpenseCount }) => [
                id,
                movementCount,
                ruleCount,
                plannedExpenseCount,
            ])
        ).toEqual([
            ['a', 2, 1, 0],
            ['b', 1, 0, 1],
            ['c', 0, 0, 0],
        ])
    })

    it('ignores usage of categories that no longer exist', () => {
        const result = toCategoriesWithUsage([category('a')], {
            movementCategoryIds: ['gone'],
            ruleCategoryIds: [],
            plannedCategoryIds: [],
        })

        expect(result).toHaveLength(1)
        expect(result[0]?.movementCount).toBe(0)
    })
})
