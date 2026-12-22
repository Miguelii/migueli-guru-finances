import { describe, expect, it } from 'vitest'
import { type Expense } from '@/types/Expense'
import { type Category, CategoryKind } from '@/types/Money'
import {
    buildExpensesSankey,
    getBudgetTotals,
    getSankeySummary,
    groupExpensesByCategory,
} from '@/modules/expenses/expenses.helpers'

const CATEGORIES: Category[] = [
    { id: 'housing', name: 'Housing', color: 'category-1', kind: CategoryKind.Expense },
    { id: 'bills', name: 'Bills & subscriptions', color: 'category-6', kind: CategoryKind.Expense },
]

const expense = (name: string, amountEur: number, categoryId: string): Expense => ({
    id: name,
    name,
    amountEur,
    categoryId,
})

const EXPENSES = [
    expense('Netflix', 13, 'bills'),
    expense('Rent', 750, 'housing'),
    expense('Electricity', 60, 'bills'),
]

const INCOME = { netSalaryEur: 2500, mealAllowanceEur: 200 }

describe('groupExpensesByCategory', () => {
    it('follows the category order and sorts each group by amount', () => {
        const groups = groupExpensesByCategory(EXPENSES, CATEGORIES)

        expect(groups.map((group) => group.categoryId)).toEqual(['housing', 'bills'])
        expect(groups.map((group) => group.label)).toEqual(['Housing', 'Bills & subscriptions'])
        expect(groups[1]?.expenses.map((item) => item.name)).toEqual(['Electricity', 'Netflix'])
        expect(groups[1]?.totalEur).toBe(73)
    })

    it('groups an expense with an unknown categoryId under Uncategorized, last', () => {
        const groups = groupExpensesByCategory(
            [...EXPENSES, expense('Mystery', 5, 'deleted-category')],
            CATEGORIES
        )

        expect(groups.map((group) => group.label)).toEqual([
            'Housing',
            'Bills & subscriptions',
            'Uncategorized',
        ])
        expect(groups[2]?.categoryId).toBeNull()
        expect(groups[2]?.expenses.map((item) => item.name)).toEqual(['Mystery'])
    })
})

describe('getBudgetTotals', () => {
    it('adds both incomes and works out the leftover', () => {
        expect(getBudgetTotals(INCOME, EXPENSES)).toEqual({
            incomeEur: 2700,
            expensesEur: 823,
            leftoverEur: 1877,
            leftoverRatio: 1877 / 2700,
        })
    })

    it('has no ratio without income', () => {
        expect(getBudgetTotals({ netSalaryEur: 0, mealAllowanceEur: 0 }, []).leftoverRatio).toBe(0)
    })
})

describe('buildExpensesSankey', () => {
    it('links sources to income, income to categories and categories to expenses', () => {
        const { nodes, links } = buildExpensesSankey(INCOME, EXPENSES, CATEGORIES)

        expect(nodes.map((node) => node.name)).toEqual([
            'Net salary',
            'Meal allowance',
            'Income',
            'Housing',
            'Rent',
            'Bills & subscriptions',
            'Electricity',
            'Netflix',
            'Left over',
        ])
        // Every node except the sources and leaves balances its inflow and outflow
        const inflow = (index: number) =>
            links.filter((link) => link.target === index).reduce((sum, l) => sum + l.value, 0)
        const outflow = (index: number) =>
            links.filter((link) => link.source === index).reduce((sum, l) => sum + l.value, 0)

        expect(inflow(2)).toBe(2700)
        expect(outflow(2)).toBe(2700)
        expect(inflow(5)).toBe(outflow(5))
    })

    it('adds a shortfall source when expenses exceed the income', () => {
        const { nodes, links } = buildExpensesSankey(
            { netSalaryEur: 500, mealAllowanceEur: 0 },
            EXPENSES,
            CATEGORIES
        )

        expect(nodes.map((node) => node.name)).toContain('Shortfall')
        expect(nodes.map((node) => node.name)).not.toContain('Left over')
        expect(links.find((link) => nodes[link.source]?.name === 'Shortfall')?.value).toBe(323)
    })

    it('grows with the number of leaves but never below the minimum height', () => {
        expect(buildExpensesSankey(INCOME, [], CATEGORIES).heightPx).toBe(320)
    })
})

describe('getSankeySummary', () => {
    it('describes the flow in one sentence', () => {
        const totals = getBudgetTotals(INCOME, EXPENSES)

        expect(getSankeySummary(totals, groupExpensesByCategory(EXPENSES, CATEGORIES))).toBe(
            'Monthly income of 2700 € split into Housing 750 €, Bills & subscriptions 73 €, with 1877 € left over.'
        )
    })
})
