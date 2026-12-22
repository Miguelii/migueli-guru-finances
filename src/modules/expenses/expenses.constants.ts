import { CATEGORY_COLOR_META } from '@/lib/money/category-colors'

// Group shown for expenses whose category was deleted or is unknown
export const UNCATEGORIZED_LABEL = 'Uncategorized'

export const UNCATEGORIZED_COLOR_META = CATEGORY_COLOR_META['category-13']

export const SANKEY_COLORS = {
    salary: 'var(--color-brand)',
    mealAllowance: 'var(--color-chart-1)',
    income: 'var(--color-chart-3)',
    leftover: 'var(--color-success)',
    shortfall: 'var(--color-destructive)',
} as const

export const SANKEY_NODE_WIDTH = 10

export const SANKEY_NODE_PADDING = 18

// Room for the labels outside the outermost columns
export const SANKEY_MARGIN = { top: 12, right: 150, bottom: 12, left: 130 } as const

export const SANKEY_MIN_HEIGHT_PX = 320

export const SANKEY_HEIGHT_PER_LEAF_PX = 44
