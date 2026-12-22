import type { MOVEMENT_DIRECTIONS } from '@/lib/constants/money'

export const DIRECTION_LABEL: Record<(typeof MOVEMENT_DIRECTIONS)[number], string> = {
    all: 'All',
    in: 'In',
    out: 'Out',
}

export const MOVEMENT_SEARCH_PLACEHOLDER = 'Search merchant or description'

export const UNCATEGORIZED_LABEL = 'Uncategorized'

export const NOT_SET_CATEGORY_VALUE = 'none'

export const NO_MOVEMENTS_MESSAGE = 'No movements in this month.'

export const NO_MATCHING_MOVEMENTS_MESSAGE = 'No movements match these filters.'
