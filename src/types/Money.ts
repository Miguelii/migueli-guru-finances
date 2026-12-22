import type { CategoryColorKey } from '@/lib/money/category-colors'

export enum CategoryKind {
    Expense = 'EXPENSE',
    Income = 'INCOME',
}

export enum CategorySource {
    Rule = 'RULE',
    Manual = 'MANUAL',
}

export type Category = {
    id: string
    name: string
    color: CategoryColorKey
    kind: CategoryKind
}

export type CategoryWithUsage = Category & {
    movementCount: number
    ruleCount: number
    plannedExpenseCount: number
}

export type CategoryRule = {
    id: string
    pattern: string
    categoryId: string
}

export type Movement = {
    id: string
    bookingDate: string
    // Signed: negative is money out, positive is money in
    amount: number
    currency: string
    counterparty: string | null
    description: string | null
    merchantKey: string
    categoryId: string | null
    categorySource: CategorySource | null
}

export type CategoryTotal = {
    // null is the "Uncategorized" bucket
    categoryId: string | null
    total: number
}

export type MerchantTotal = {
    merchantKey: string
    label: string
    total: number
}

export type MonthTotals = {
    month: string
    moneyIn: number
    moneyOut: number
}

export type MonthOverview = MonthTotals & {
    net: number
    spending: CategoryTotal[]
    income: CategoryTotal[]
    topMerchants: MerchantTotal[]
}
