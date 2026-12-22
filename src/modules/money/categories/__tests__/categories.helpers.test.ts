import { describe, expect, it } from 'vitest'
import {
    buildDeleteMessage,
    groupCategoriesByKind,
    toRuleRows,
} from '@/modules/money/categories/categories.helpers'
import { CategoryKind, type CategoryWithUsage } from '@/types/Money'

const category = (overrides: Partial<CategoryWithUsage> = {}): CategoryWithUsage => ({
    id: 'c1',
    name: 'Food',
    color: 'category-3',
    kind: CategoryKind.Expense,
    movementCount: 0,
    ruleCount: 0,
    plannedExpenseCount: 0,
    ...overrides,
})

describe('buildDeleteMessage', () => {
    it('blocks the delete while planned expenses use the category', () => {
        const message = buildDeleteMessage(category({ plannedExpenseCount: 2, movementCount: 5 }))

        expect(message.blocked).toBe(true)
        expect(message.text).toContain('2 planned expenses')
    })

    it('uses the singular for a single planned expense', () => {
        expect(buildDeleteMessage(category({ plannedExpenseCount: 1 })).text).toContain(
            '1 planned expense.'
        )
    })

    it('warns that movements become uncategorized and the rules are removed', () => {
        const message = buildDeleteMessage(category({ movementCount: 12, ruleCount: 3 }))

        expect(message.blocked).toBe(false)
        expect(message.text).toContain('12 movements become Uncategorized')
        expect(message.text).toContain('3 rules')
    })

    it('asks for a plain confirmation when nothing uses the category', () => {
        expect(buildDeleteMessage(category())).toEqual({
            blocked: false,
            text: 'Delete "Food"? Nothing uses it yet.',
        })
    })
})

describe('groupCategoriesByKind', () => {
    it('splits expense and income categories keeping their order', () => {
        const groups = groupCategoriesByKind([
            category({ id: 'a', kind: CategoryKind.Income }),
            category({ id: 'b' }),
            category({ id: 'c' }),
        ])

        expect(groups.expense.map(({ id }) => id)).toEqual(['b', 'c'])
        expect(groups.income.map(({ id }) => id)).toEqual(['a'])
    })
})

describe('toRuleRows', () => {
    it('pairs each rule with its category and puts a rule of a deleted category last', () => {
        const rows = toRuleRows(
            [
                { id: 'r1', pattern: 'gone', categoryId: 'missing' },
                { id: 'r2', pattern: 'continente', categoryId: 'c1' },
            ],
            [category()]
        )

        expect(rows.map((row) => [row.pattern, row.category?.name ?? null])).toEqual([
            ['continente', 'Food'],
            ['gone', null],
        ])
    })
})
