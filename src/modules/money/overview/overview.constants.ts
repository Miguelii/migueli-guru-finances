export const UNCATEGORIZED_NAME = 'Uncategorized'

// Color of the Uncategorized slice: the "Other" color of the palette
export const UNCATEGORIZED_COLOR_KEY = 'category-13' as const

export const TREND_CHART_CONFIG = {
    moneyIn: { label: 'Money in', color: 'var(--color-success)' },
    moneyOut: { label: 'Money out', color: 'var(--color-chart-1)' },
} as const

export const NO_SPENDING_MESSAGE = 'No spending in this month.'

export const NO_INCOME_MESSAGE = 'No money came in this month.'

export const NO_MERCHANTS_MESSAGE = 'No spending to rank yet.'
