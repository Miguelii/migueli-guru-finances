import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '@/_bff/modules/money/money.constants'
import { CATEGORY_COLOR_KEYS } from '@/lib/money/category-colors'
import { CategoryKind } from '@/types/Money'

describe('DEFAULT_CATEGORIES', () => {
    it('has 16 categories with unique names', () => {
        expect(DEFAULT_CATEGORIES).toHaveLength(16)

        const names = DEFAULT_CATEGORIES.map(({ name }) => name.toLowerCase())

        expect(new Set(names).size).toBe(16)
    })

    it('has 13 expense and 3 income categories', () => {
        const income = DEFAULT_CATEGORIES.filter(({ kind }) => kind === CategoryKind.Income)

        expect(income.map(({ name }) => name)).toEqual(['Salary', 'Refunds', 'Transfers in'])
        expect(DEFAULT_CATEGORIES).toHaveLength(income.length + 13)
    })

    it('keeps the legacy key of every old expense category', () => {
        const legacyKeys = DEFAULT_CATEGORIES.flatMap(({ legacyKey }) =>
            legacyKey === null ? [] : [legacyKey]
        )

        expect(legacyKeys).toEqual([
            'HOUSING',
            'GYM',
            'FOOD',
            'TRANSPORT',
            'CAR',
            'BILLS',
            'HEALTH',
            'LEISURE',
            'SAVING',
            'VACATION_FUND',
            'INVESTMENT',
            'GENERAL_EXPENSES',
            'OTHER',
        ])
    })

    it('only uses palette colors, one distinct color per default category', () => {
        const colors = DEFAULT_CATEGORIES.map(({ color }) => color)

        expect(colors.every((color) => CATEGORY_COLOR_KEYS.includes(color))).toBe(true)
        expect(new Set(colors).size).toBe(16)
    })
})
