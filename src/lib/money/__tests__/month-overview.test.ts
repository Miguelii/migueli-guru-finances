import { describe, expect, it } from 'vitest'
import { computeMonthOverview, computeMonthlyTrend } from '@/lib/money/month-overview'
import { type Category, CategoryKind, type Movement } from '@/types/Money'

const categories: Category[] = [
    { id: 'food', name: 'Food', color: 'category-3', kind: CategoryKind.Expense },
    { id: 'salary', name: 'Salary', color: 'category-14', kind: CategoryKind.Income },
]

let counter = 0

const movement = (overrides: Partial<Movement>): Movement => {
    counter += 1

    return {
        id: `m${counter}`,
        bookingDate: '2026-12-10',
        amount: -10,
        currency: 'EUR',
        counterparty: 'Shop',
        description: null,
        merchantKey: 'shop',
        categoryId: null,
        categorySource: null,
        ...overrides,
    }
}

describe('computeMonthOverview', () => {
    it('reduces an expense category by a refund booked in it', () => {
        const overview = computeMonthOverview(
            '2026-12',
            [
                movement({ amount: -50, categoryId: 'food' }),
                movement({ amount: 10, categoryId: 'food' }),
            ],
            categories
        )

        expect(overview.spending).toEqual([{ categoryId: 'food', total: 40 }])
        expect(overview.moneyOut).toBe(40)
        expect(overview.moneyIn).toBe(0)
    })

    it('sums income categories as money in', () => {
        const overview = computeMonthOverview(
            '2026-12',
            [movement({ amount: 1500, categoryId: 'salary', merchantKey: 'acme' })],
            categories
        )

        expect(overview.income).toEqual([{ categoryId: 'salary', total: 1500 }])
        expect(overview.moneyIn).toBe(1500)
    })

    it('puts uncategorized movements in the bucket of their sign', () => {
        const overview = computeMonthOverview(
            '2026-12',
            [movement({ amount: -20 }), movement({ amount: 30 })],
            categories
        )

        expect(overview.spending).toEqual([{ categoryId: null, total: 20 }])
        expect(overview.income).toEqual([{ categoryId: null, total: 30 }])
    })

    it('treats an unknown category id as uncategorized', () => {
        const overview = computeMonthOverview(
            '2026-12',
            [movement({ amount: -15, categoryId: 'deleted-category' })],
            categories
        )

        expect(overview.spending).toEqual([{ categoryId: null, total: 15 }])
    })

    it('has a net equal to money in minus money out and to the sum of all amounts', () => {
        const movements = [
            movement({ amount: -50, categoryId: 'food' }),
            movement({ amount: 10, categoryId: 'food' }),
            movement({ amount: 1500, categoryId: 'salary' }),
            movement({ amount: -0.1 }),
            movement({ amount: -0.2 }),
        ]
        const overview = computeMonthOverview('2026-12', movements, categories)

        expect(overview.net).toBeCloseTo(overview.moneyIn - overview.moneyOut, 2)
        expect(overview.net).toBeCloseTo(1459.7, 2)
    })

    it('counts a movement booked on the first of the month and not the one before', () => {
        const overview = computeMonthOverview(
            '2026-12',
            [
                movement({ amount: -10, bookingDate: '2026-12-01' }),
                movement({ amount: -99, bookingDate: '2026-11-30' }),
            ],
            categories
        )

        expect(overview.moneyOut).toBe(10)
    })

    it('sorts buckets by total and lists at most five money-out merchants', () => {
        const movements = ['a', 'b', 'c', 'd', 'e', 'f'].map((key, index) =>
            movement({
                amount: -(index + 1),
                merchantKey: key,
                counterparty: key.toUpperCase(),
            })
        )
        movements.push(movement({ amount: 500, merchantKey: 'salary', counterparty: 'ACME' }))

        const overview = computeMonthOverview('2026-12', movements, categories)

        expect(overview.topMerchants).toHaveLength(5)
        expect(overview.topMerchants[0]).toEqual({ merchantKey: 'f', label: 'F', total: 6 })
        expect(overview.topMerchants.some(({ merchantKey }) => merchantKey === 'salary')).toBe(
            false
        )
    })

    it('returns zeros and empty lists for a month without movements', () => {
        const overview = computeMonthOverview('2026-12', [], categories)

        expect(overview).toEqual({
            month: '2026-12',
            moneyIn: 0,
            moneyOut: 0,
            net: 0,
            spending: [],
            income: [],
            topMerchants: [],
        })
    })
})

describe('computeMonthlyTrend', () => {
    it('returns one entry per month in order, with zeros for empty months', () => {
        const trend = computeMonthlyTrend(
            ['2026-11', '2026-12'],
            [movement({ amount: -25, bookingDate: '2026-12-05' })],
            categories
        )

        expect(trend).toEqual([
            { month: '2026-11', moneyIn: 0, moneyOut: 0 },
            { month: '2026-12', moneyIn: 0, moneyOut: 25 },
        ])
    })
})
