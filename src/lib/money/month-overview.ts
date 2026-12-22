import { toMonthKey } from '@/lib/money/month'
import {
    type Category,
    type CategoryTotal,
    CategoryKind,
    type MerchantTotal,
    type Movement,
    type MonthOverview,
    type MonthTotals,
} from '@/types/Money'

export const TOP_MERCHANTS_LIMIT = 5

const round = (value: number) => Math.round(value * 100) / 100

function toSortedTotals(totals: Map<string | null, number>): CategoryTotal[] {
    return [...totals.entries()]
        .flatMap(([categoryId, total]) =>
            round(total) === 0 ? [] : [{ categoryId, total: round(total) }]
        )
        .toSorted((a, b) => b.total - a.total)
}

function add(totals: Map<string | null, number>, key: string | null, value: number) {
    totals.set(key, (totals.get(key) ?? 0) + value)
}

function toTopMerchants(movements: Movement[]): MerchantTotal[] {
    const merchants = new Map<string, MerchantTotal>()

    for (const movement of movements) {
        if (movement.amount >= 0) continue

        const label = movement.counterparty ?? movement.description ?? movement.merchantKey
        const key = movement.merchantKey || label
        const current = merchants.get(key)

        merchants.set(key, {
            merchantKey: movement.merchantKey,
            label: current?.label ?? label,
            total: (current?.total ?? 0) - movement.amount,
        })
    }

    return [...merchants.values()]
        .map((merchant) => ({ ...merchant, total: round(merchant.total) }))
        .toSorted((a, b) => b.total - a.total)
        .slice(0, TOP_MERCHANTS_LIMIT)
}

/**
 * Money in, money out and the breakdowns of one month. An expense category's spending is minus
 * the sum of its movements (a refund reduces it), an income category's total is the sum.
 * Uncategorized movements (or ones whose category no longer exists) go to the `null` bucket of
 * their sign: spending when negative, income when positive.
 *
 * @param month - `YYYY-MM`
 * @param movements - Movements of any period, the month is filtered here
 * @param categories - The user's categories
 */
export function computeMonthOverview(
    month: string,
    movements: Movement[],
    categories: Category[]
): MonthOverview {
    const kindById = new Map(categories.map(({ id, kind }) => [id, kind]))
    const monthMovements = movements.filter(({ bookingDate }) => toMonthKey(bookingDate) === month)

    const spending = new Map<string | null, number>()
    const income = new Map<string | null, number>()

    for (const { amount, categoryId } of monthMovements) {
        const kind = categoryId === null ? undefined : kindById.get(categoryId)

        if (kind === CategoryKind.Expense) {
            add(spending, categoryId, -amount)
        } else if (kind === CategoryKind.Income) {
            add(income, categoryId, amount)
        } else if (amount < 0) {
            add(spending, null, -amount)
        } else {
            add(income, null, amount)
        }
    }

    const sum = (totals: Map<string | null, number>) =>
        round([...totals.values()].reduce((total, value) => total + value, 0))

    const moneyIn = sum(income)
    const moneyOut = sum(spending)

    return {
        month,
        moneyIn,
        moneyOut,
        net: round(moneyIn - moneyOut),
        spending: toSortedTotals(spending),
        income: toSortedTotals(income),
        topMerchants: toTopMerchants(monthMovements),
    }
}

export function computeMonthlyTrend(
    months: string[],
    movements: Movement[],
    categories: Category[]
): MonthTotals[] {
    return months.map((month) => {
        const { moneyIn, moneyOut } = computeMonthOverview(month, movements, categories)

        return { month, moneyIn, moneyOut }
    })
}
