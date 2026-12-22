import { CategoryKind } from '@/types/Money'

export const CATEGORY_KIND_LABEL = {
    [CategoryKind.Expense]: 'Spending',
    [CategoryKind.Income]: 'Income',
} as const

export const CATEGORY_NAME_MAX_LENGTH = 40

export const RULE_PATTERN_MAX_LENGTH = 80

export const CATEGORIES_EMPTY_MESSAGE = 'No categories yet. Add one to start sorting movements.'

export const RULES_EMPTY_MESSAGE =
    'No rules yet. Change the category of a movement and choose to always use it for that merchant.'
