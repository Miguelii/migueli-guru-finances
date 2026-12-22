import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'
import { formatMonthTick } from '@/lib/portfolio/formaters'
import {
    UNCATEGORIZED_COLOR_KEY,
    UNCATEGORIZED_NAME,
} from '@/modules/money/overview/overview.constants'
import type { Category, CategoryTotal, MonthTotals } from '@/types/Money'

export type ChartSlice = {
    name: string
    value: number
    color: string
}

export type TrendPoint = {
    label: string
    moneyIn: number
    moneyOut: number
}

/**
 * Slices of a category breakdown, biggest first. A null or unknown category id (deleted
 * category) goes into one "Uncategorized" slice, and totals at or below zero are dropped.
 *
 * @param totals - Totals per category id of the month.
 * @param categories - The user's categories.
 */
export function toChartSlices(totals: CategoryTotal[], categories: Category[]): ChartSlice[] {
    const byId = new Map(categories.map((category) => [category.id, category]))
    const slices: ChartSlice[] = []
    let uncategorized = 0

    for (const { categoryId, total } of totals) {
        if (total <= 0) continue

        const category = categoryId === null ? undefined : byId.get(categoryId)

        if (category === undefined) {
            uncategorized += total
        } else {
            slices.push({
                name: category.name,
                value: total,
                color: CATEGORY_COLOR_META[category.color].chartColor,
            })
        }
    }

    if (uncategorized > 0) {
        slices.push({
            name: UNCATEGORIZED_NAME,
            value: Math.round(uncategorized * 100) / 100,
            color: CATEGORY_COLOR_META[UNCATEGORIZED_COLOR_KEY].chartColor,
        })
    }

    return slices.toSorted((a, b) => b.value - a.value)
}

export function toShare(value: number, total: number): number {
    return total > 0 ? (value / total) * 100 : 0
}

export function toTrendData(trend: MonthTotals[]): TrendPoint[] {
    return trend.map(({ month, moneyIn, moneyOut }) => ({
        label: formatMonthTick(month),
        moneyIn,
        moneyOut,
    }))
}
