import { describe, expect, it } from 'vitest'
import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { formatMonthTick } from '@/lib/portfolio/formaters'
import { toChartSlices, toShare, toTrendData } from '@/modules/money/overview/overview.helpers'
import { type Category, CategoryKind } from '@/types/Money'

const categories: Category[] = [
    { id: 'food', name: 'Food', color: 'category-3', kind: CategoryKind.Expense },
    { id: 'gym', name: 'Gym', color: 'category-2', kind: CategoryKind.Expense },
]

describe('toChartSlices', () => {
    it('resolves names and colors from the categories', () => {
        expect(
            toChartSlices(
                [
                    { categoryId: 'food', total: 200 },
                    { categoryId: 'gym', total: 30 },
                ],
                categories
            )
        ).toEqual([
            { name: 'Food', value: 200, color: CATEGORY_COLOR_META['category-3'].chartColor },
            { name: 'Gym', value: 30, color: CATEGORY_COLOR_META['category-2'].chartColor },
        ])
    })

    it('merges null and unknown category ids into one Uncategorized slice', () => {
        const slices = toChartSlices(
            [
                { categoryId: null, total: 40 },
                { categoryId: 'deleted', total: 10 },
                { categoryId: 'food', total: 100 },
            ],
            categories
        )

        expect(slices).toEqual([
            { name: 'Food', value: 100, color: CATEGORY_COLOR_META['category-3'].chartColor },
            {
                name: 'Uncategorized',
                value: 50,
                color: CATEGORY_COLOR_META['category-13'].chartColor,
            },
        ])
    })

    it('drops zero and negative totals', () => {
        expect(
            toChartSlices(
                [
                    { categoryId: 'food', total: 0 },
                    { categoryId: 'gym', total: -5 },
                ],
                categories
            )
        ).toEqual([])
    })
})

describe('toShare', () => {
    it('returns the percentage of the total', () => {
        expect(toShare(25, 200)).toBe(12.5)
    })

    it('is 0 without a total', () => {
        expect(toShare(10, 0)).toBe(0)
    })
})

describe('toTrendData', () => {
    it('labels each month and keeps the totals', () => {
        const data = toTrendData([{ month: '2026-12', moneyIn: 1500, moneyOut: 900 }])

        expect(data).toEqual([{ label: formatMonthTick('2026-12'), moneyIn: 1500, moneyOut: 900 }])
    })
})
