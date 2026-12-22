import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import type { Expense } from '@/types/Expense'
import type { Category } from '@/types/Money'
import {
    SANKEY_COLORS,
    SANKEY_HEIGHT_PER_LEAF_PX,
    SANKEY_MIN_HEIGHT_PX,
    UNCATEGORIZED_COLOR_META,
    UNCATEGORIZED_LABEL,
} from '@/modules/expenses/expenses.constants'

export type ExpenseGroup = {
    // null is the "Uncategorized" group
    categoryId: string | null
    label: string
    // SVG fill for the chart
    color: string
    // Swatch class for lists
    swatchClassName: string
    totalEur: number
    expenses: Expense[]
}

export type BudgetTotals = {
    incomeEur: number
    expensesEur: number
    // Negative when the expenses are above the income
    leftoverEur: number
    leftoverRatio: number
}

export type SankeyNodeMeta = {
    name: string
    color: string
    valueEur: number
    isSource: boolean
}

export type SankeyLinkMeta = {
    source: number
    target: number
    value: number
    color: string
}

export type ExpensesSankey = {
    nodes: SankeyNodeMeta[]
    links: SankeyLinkMeta[]
    heightPx: number
}

type Income = {
    netSalaryEur: number
    mealAllowanceEur: number
}

function toGroup(
    meta: Pick<ExpenseGroup, 'categoryId' | 'label' | 'color' | 'swatchClassName'>,
    expenses: Expense[]
): ExpenseGroup[] {
    if (expenses.length === 0) return []

    const sorted = expenses.toSorted((a, b) => b.amountEur - a.amountEur)

    return [
        {
            ...meta,
            totalEur: sorted.reduce((sum, expense) => sum + expense.amountEur, 0),
            expenses: sorted,
        },
    ]
}

/**
 * Expenses grouped by category in the order of `categories`, biggest expense first inside
 * each group. Categories without expenses are left out. Expenses whose category no longer
 * exists go to an "Uncategorized" group at the end.
 *
 * @param expenses - The user's monthly expenses.
 * @param categories - The user's categories.
 */
export function groupExpensesByCategory(
    expenses: Expense[],
    categories: Category[]
): ExpenseGroup[] {
    const known = new Set(categories.map(({ id }) => id))

    const groups = categories.flatMap((category) => {
        const { chartColor, swatchClassName } = CATEGORY_COLOR_META[category.color]

        return toGroup(
            { categoryId: category.id, label: category.name, color: chartColor, swatchClassName },
            expenses.filter((expense) => expense.categoryId === category.id)
        )
    })

    const uncategorized = toGroup(
        {
            categoryId: null,
            label: UNCATEGORIZED_LABEL,
            color: UNCATEGORIZED_COLOR_META.chartColor,
            swatchClassName: UNCATEGORIZED_COLOR_META.swatchClassName,
        },
        expenses.filter((expense) => !known.has(expense.categoryId))
    )

    return [...groups, ...uncategorized]
}

export function getBudgetTotals(income: Income, expenses: Expense[]): BudgetTotals {
    const incomeEur = income.netSalaryEur + income.mealAllowanceEur
    const expensesEur = expenses.reduce((sum, expense) => sum + expense.amountEur, 0)
    const leftoverEur = incomeEur - expensesEur

    return {
        incomeEur,
        expensesEur,
        leftoverEur,
        leftoverRatio: incomeEur > 0 ? leftoverEur / incomeEur : 0,
    }
}

/**
 * Builds the Sankey flow: income sources → Income → categories → each expense, plus a
 * "Left over" branch out of Income. When expenses are above the income a "Shortfall"
 * source fills the gap so every flow still balances.
 *
 * @param income - Monthly net salary and meal allowance.
 * @param expenses - The user's monthly expenses.
 * @param categories - The user's categories.
 */
export function buildExpensesSankey(
    income: Income,
    expenses: Expense[],
    categories: Category[]
): ExpensesSankey {
    const totals = getBudgetTotals(income, expenses)
    const nodes: SankeyNodeMeta[] = []
    const links: SankeyLinkMeta[] = []

    const addNode = (node: SankeyNodeMeta) => nodes.push(node) - 1
    const incomeSources = [
        { name: 'Net salary', valueEur: income.netSalaryEur, color: SANKEY_COLORS.salary },
        {
            name: 'Meal allowance',
            valueEur: income.mealAllowanceEur,
            color: SANKEY_COLORS.mealAllowance,
        },
        {
            name: 'Shortfall',
            valueEur: Math.max(0, -totals.leftoverEur),
            color: SANKEY_COLORS.shortfall,
        },
    ].filter((source) => source.valueEur > 0)

    const sourceIndexes = incomeSources.map((source) => addNode({ ...source, isSource: true }))
    const incomeIndex = addNode({
        name: 'Income',
        valueEur: Math.max(totals.incomeEur, totals.expensesEur),
        color: SANKEY_COLORS.income,
        isSource: false,
    })

    sourceIndexes.forEach((sourceIndex) => {
        const source = nodes[sourceIndex]!
        links.push({
            source: sourceIndex,
            target: incomeIndex,
            value: source.valueEur,
            color: source.color,
        })
    })

    let leafCount = 0

    for (const group of groupExpensesByCategory(expenses, categories)) {
        const categoryIndex = addNode({
            name: group.label,
            valueEur: group.totalEur,
            color: group.color,
            isSource: false,
        })
        links.push({
            source: incomeIndex,
            target: categoryIndex,
            value: group.totalEur,
            color: group.color,
        })

        for (const expense of group.expenses) {
            const expenseIndex = addNode({
                name: expense.name,
                valueEur: expense.amountEur,
                color: group.color,
                isSource: false,
            })
            links.push({
                source: categoryIndex,
                target: expenseIndex,
                value: expense.amountEur,
                color: group.color,
            })
            leafCount++
        }
    }

    if (totals.leftoverEur > 0) {
        const leftoverIndex = addNode({
            name: 'Left over',
            valueEur: totals.leftoverEur,
            color: SANKEY_COLORS.leftover,
            isSource: false,
        })
        links.push({
            source: incomeIndex,
            target: leftoverIndex,
            value: totals.leftoverEur,
            color: SANKEY_COLORS.leftover,
        })
        leafCount++
    }

    return {
        nodes,
        links,
        heightPx: Math.max(SANKEY_MIN_HEIGHT_PX, leafCount * SANKEY_HEIGHT_PER_LEAF_PX),
    }
}

/**
 * One-sentence description of the flow for screen readers (the chart is an image to them).
 *
 * @param totals - Monthly income, expenses and leftover.
 * @param groups - Expenses grouped by category.
 */
export function getSankeySummary(totals: BudgetTotals, groups: ExpenseGroup[]): string {
    const categories = groups
        .map((group) => `${group.label} ${Math.round(group.totalEur)} €`)
        .join(', ')
    const balance =
        totals.leftoverEur >= 0
            ? `${Math.round(totals.leftoverEur)} € left over`
            : `${Math.round(-totals.leftoverEur)} € over budget`

    return `Monthly income of ${Math.round(totals.incomeEur)} € split into ${categories || 'no expenses'}, with ${balance}.`
}
