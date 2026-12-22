import type { CategoryColorKey } from '@/lib/money/category-colors'
import { CategoryKind } from '@/types/Money'

export const MOVEMENTS_CACHE_KEY = 'getMovements'

export const GET_CATEGORIES_CACHE_KEY = 'getCategories'

export const GET_CATEGORY_RULES_CACHE_KEY = 'getCategoryRules'

export const GET_MOVEMENTS_REVALIDATE_TIME = 43200 // 12h, the sync cron expires it

export const GET_CATEGORIES_REVALIDATE_TIME = 14400 // 4h, only changes through this app

// Postgres error codes handled by the services
export const UNIQUE_VIOLATION_CODE = '23505'
export const FOREIGN_KEY_VIOLATION_CODE = '23503'

// PostgREST returns at most this many rows per request
export const PAGE_SIZE = 1000

// Ids per `in (...)` filter, keeps the request URL short
export const UPDATE_CHUNK_SIZE = 100

export const OVERVIEW_TREND_MONTHS = 6

/**
 * Builds the per-user cache tag for the movements (the bare cache key stays as a global tag
 * for the sync cron, which updates every user).
 *
 * @param userId - Owner of the cached movements
 */
export const getMovementsCacheTag = (userId: string) => `${MOVEMENTS_CACHE_KEY}:${userId}`

export const getCategoriesCacheTag = (userId: string) => `${GET_CATEGORIES_CACHE_KEY}:${userId}`

export const getCategoryRulesCacheTag = (userId: string) =>
    `${GET_CATEGORY_RULES_CACHE_KEY}:${userId}`

type DefaultCategory = {
    name: string
    color: CategoryColorKey
    kind: CategoryKind
    // Value of the old `ExpenseCategory` enum, null for categories created after it
    legacyKey: string | null
}

// Same list, order and colors as `expense_categories_seed.sql`
export const DEFAULT_CATEGORIES: DefaultCategory[] = [
    { name: 'Housing', color: 'category-1', kind: CategoryKind.Expense, legacyKey: 'HOUSING' },
    { name: 'Gym', color: 'category-2', kind: CategoryKind.Expense, legacyKey: 'GYM' },
    { name: 'Food', color: 'category-3', kind: CategoryKind.Expense, legacyKey: 'FOOD' },
    { name: 'Transport', color: 'category-4', kind: CategoryKind.Expense, legacyKey: 'TRANSPORT' },
    { name: 'Car', color: 'category-5', kind: CategoryKind.Expense, legacyKey: 'CAR' },
    {
        name: 'Bills & subscriptions',
        color: 'category-6',
        kind: CategoryKind.Expense,
        legacyKey: 'BILLS',
    },
    { name: 'Health', color: 'category-7', kind: CategoryKind.Expense, legacyKey: 'HEALTH' },
    { name: 'Leisure', color: 'category-8', kind: CategoryKind.Expense, legacyKey: 'LEISURE' },
    { name: 'Saving', color: 'category-9', kind: CategoryKind.Expense, legacyKey: 'SAVING' },
    {
        name: 'Vacation fund',
        color: 'category-10',
        kind: CategoryKind.Expense,
        legacyKey: 'VACATION_FUND',
    },
    {
        name: 'Investment',
        color: 'category-11',
        kind: CategoryKind.Expense,
        legacyKey: 'INVESTMENT',
    },
    {
        name: 'General expenses',
        color: 'category-12',
        kind: CategoryKind.Expense,
        legacyKey: 'GENERAL_EXPENSES',
    },
    { name: 'Other', color: 'category-13', kind: CategoryKind.Expense, legacyKey: 'OTHER' },
    { name: 'Salary', color: 'category-14', kind: CategoryKind.Income, legacyKey: null },
    { name: 'Refunds', color: 'category-15', kind: CategoryKind.Income, legacyKey: null },
    { name: 'Transfers in', color: 'category-16', kind: CategoryKind.Income, legacyKey: null },
]
