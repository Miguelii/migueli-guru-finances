import { unstable_cache } from 'next/cache'
import { DBTables, type SbClient } from '@/_bff/common/db/types'
import {
    GET_CATEGORIES_CACHE_KEY,
    GET_CATEGORIES_REVALIDATE_TIME,
    GET_CATEGORY_RULES_CACHE_KEY,
    GET_MOVEMENTS_REVALIDATE_TIME,
    MOVEMENTS_CACHE_KEY,
    PAGE_SIZE,
    UPDATE_CHUNK_SIZE,
    getCategoriesCacheTag,
    getCategoryRulesCacheTag,
    getMovementsCacheTag,
} from '@/_bff/modules/money/money.constants'
import type { CreateCategoryProps, UpdateCategoryProps } from '@/_bff/modules/money/money.dto'
import { toMonthKey } from '@/lib/money/month'
import type { CategoryColorKey } from '@/lib/money/category-colors'
import type { CategoryKind, CategorySource } from '@/types/Money'

export type CategoryRow = {
    id: string
    name: string
    color: CategoryColorKey
    kind: CategoryKind
}

export type RuleRow = {
    id: string
    pattern: string
    category_id: string
}

export type MovementRow = {
    id: string
    booking_date: string
    // `numeric` column: PostgREST may serialize it as a string
    amount: number | string
    currency: string
    counterparty: string | null
    description: string | null
    merchant_key: string
    category_id: string | null
    category_source: CategorySource | null
}

export type RecomputeRow = Pick<
    MovementRow,
    'id' | 'merchant_key' | 'category_id' | 'category_source'
>

type PageResult<T> = { data: T[] | null; error: { message: string } | null }

const CATEGORY_COLUMNS = 'id, name, color, kind'
const RULE_COLUMNS = 'id, pattern, category_id'
const MOVEMENT_COLUMNS =
    'id, booking_date, amount, currency, counterparty, description, merchant_key, category_id, category_source'

// PostgREST caps every response (1000 rows by default), so large reads go page by page
async function readAllPages<T>(
    readPage: (from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<T[]> {
    const rows: T[] = []

    for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await readPage(from, from + PAGE_SIZE - 1)

        if (error) throw error

        const page = data ?? []
        rows.push(...page)

        if (page.length < PAGE_SIZE) return rows
    }
}

// Categories

export const getCategoriesByUserIdFn = (supabaseClient: SbClient, userId: string) =>
    unstable_cache(
        async () => {
            const { data, error } = await selectCategories(supabaseClient, userId)

            if (error) throw error

            return data ?? []
        },
        [GET_CATEGORIES_CACHE_KEY, userId],
        {
            revalidate: GET_CATEGORIES_REVALIDATE_TIME,
            tags: [GET_CATEGORIES_CACHE_KEY, getCategoriesCacheTag(userId)],
        }
    )

export function selectCategories(supabaseClient: SbClient, userId: string) {
    return supabaseClient
        .from(DBTables.EXPENSE_CATEGORIES)
        .select(CATEGORY_COLUMNS)
        .eq('user_id', userId)
        .order('name', { ascending: true })
        .overrideTypes<CategoryRow[]>()
}

export function insertCategories(
    supabaseClient: SbClient,
    userId: string,
    categories: { name: string; color: string; kind: string; legacy_key: string | null }[]
) {
    return supabaseClient
        .from(DBTables.EXPENSE_CATEGORIES)
        .insert(categories.map((category) => ({ ...category, user_id: userId })))
}

export function insertCategory(
    supabaseClient: SbClient,
    userId: string,
    props: CreateCategoryProps
) {
    return supabaseClient
        .from(DBTables.EXPENSE_CATEGORIES)
        .insert({ ...props, user_id: userId })
        .select(CATEGORY_COLUMNS)
        .single<CategoryRow>()
}

export function updateCategoryById(
    supabaseClient: SbClient,
    userId: string,
    props: UpdateCategoryProps
) {
    const { id, ...fields } = props

    return supabaseClient
        .from(DBTables.EXPENSE_CATEGORIES)
        .update(fields)
        .eq('id', id)
        .eq('user_id', userId)
        .select(CATEGORY_COLUMNS)
        .maybeSingle<CategoryRow>()
}

export function deleteCategoryById(supabaseClient: SbClient, userId: string, id: string) {
    return supabaseClient
        .from(DBTables.EXPENSE_CATEGORIES)
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle<{ id: string }>()
}

// Turns the movements of a category into plain uncategorized ones (not manual) before it is
// deleted, so the rules can categorize them again afterwards
export function releaseCategoryMovements(supabaseClient: SbClient, userId: string, id: string) {
    return supabaseClient
        .from(DBTables.BANK_TRANSACTIONS)
        .update({ category_source: null })
        .eq('user_id', userId)
        .eq('category_id', id)
}

export async function selectMovementCategoryIds(supabaseClient: SbClient, userId: string) {
    return readAllPages((from, to) =>
        supabaseClient
            .from(DBTables.BANK_TRANSACTIONS)
            .select('category_id')
            .eq('user_id', userId)
            .not('category_id', 'is', null)
            .order('id')
            .range(from, to)
            .overrideTypes<{ category_id: string }[]>()
    )
}

export function selectRuleCategoryIds(supabaseClient: SbClient, userId: string) {
    return supabaseClient
        .from(DBTables.CATEGORY_RULES)
        .select('category_id')
        .eq('user_id', userId)
        .overrideTypes<{ category_id: string }[]>()
}

// Raw planned expenses JSON, parsed with `plannedExpensesSchema`
export function selectPlannedExpensesJson(supabaseClient: SbClient, userId: string) {
    return supabaseClient
        .from(DBTables.USER_SETTINGS)
        .select('monthly_expenses')
        .eq('user_id', userId)
        .maybeSingle<{ monthly_expenses: unknown }>()
}

// Rules

export const getRulesByUserIdFn = (supabaseClient: SbClient, userId: string) =>
    unstable_cache(
        async () => {
            const { data, error } = await selectRules(supabaseClient, userId)

            if (error) throw error

            return data ?? []
        },
        [GET_CATEGORY_RULES_CACHE_KEY, userId],
        {
            revalidate: GET_CATEGORIES_REVALIDATE_TIME,
            tags: [GET_CATEGORY_RULES_CACHE_KEY, getCategoryRulesCacheTag(userId)],
        }
    )

// Uncached: every rule change recomputes categories from the latest rules
export function selectRules(supabaseClient: SbClient, userId: string) {
    return supabaseClient
        .from(DBTables.CATEGORY_RULES)
        .select(RULE_COLUMNS)
        .eq('user_id', userId)
        .order('pattern', { ascending: true })
        .overrideTypes<RuleRow[]>()
}

export function upsertRule(
    supabaseClient: SbClient,
    userId: string,
    props: { pattern: string; categoryId: string }
) {
    return supabaseClient
        .from(DBTables.CATEGORY_RULES)
        .upsert(
            { user_id: userId, pattern: props.pattern, category_id: props.categoryId },
            { onConflict: 'user_id,pattern' }
        )
}

export function updateRuleById(
    supabaseClient: SbClient,
    userId: string,
    props: { id: string; pattern: string; categoryId: string }
) {
    return supabaseClient
        .from(DBTables.CATEGORY_RULES)
        .update({ pattern: props.pattern, category_id: props.categoryId })
        .eq('id', props.id)
        .eq('user_id', userId)
        .select(RULE_COLUMNS)
        .maybeSingle<RuleRow>()
}

export function deleteRuleById(supabaseClient: SbClient, userId: string, id: string) {
    return supabaseClient
        .from(DBTables.CATEGORY_RULES)
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle<{ id: string }>()
}

// Movements

/**
 * Cached movements booked between two dates (inclusive). Shared by the Movements tab (one
 * month) and the Overview tab (a few months).
 *
 * @param supabaseClient
 * @param userId - Scopes the query and the cache key
 * @param from - First day, `YYYY-MM-DD`
 * @param to - Last day, `YYYY-MM-DD`
 */
export const getMovementsInRangeFn = (
    supabaseClient: SbClient,
    userId: string,
    from: string,
    to: string
) =>
    unstable_cache(
        async () =>
            readAllPages((start, end) =>
                supabaseClient
                    .from(DBTables.BANK_TRANSACTIONS)
                    .select(MOVEMENT_COLUMNS)
                    .eq('user_id', userId)
                    .gte('booking_date', from)
                    .lte('booking_date', to)
                    .order('booking_date', { ascending: false })
                    .order('id')
                    .range(start, end)
                    .overrideTypes<MovementRow[]>()
            ),
        [MOVEMENTS_CACHE_KEY, userId, from, to],
        {
            revalidate: GET_MOVEMENTS_REVALIDATE_TIME,
            tags: [MOVEMENTS_CACHE_KEY, getMovementsCacheTag(userId)],
        }
    )

// `YYYY-MM` of every month with at least one movement, newest first
export const getMovementMonthsFn = (supabaseClient: SbClient, userId: string) =>
    unstable_cache(
        async () => {
            const rows = await readAllPages((from, to) =>
                supabaseClient
                    .from(DBTables.BANK_TRANSACTIONS)
                    .select('booking_date')
                    .eq('user_id', userId)
                    .order('booking_date', { ascending: false })
                    .order('id')
                    .range(from, to)
                    .overrideTypes<{ booking_date: string }[]>()
            )

            return [...new Set(rows.map(({ booking_date }) => toMonthKey(booking_date)))]
        },
        [MOVEMENTS_CACHE_KEY, userId, 'months'],
        {
            revalidate: GET_MOVEMENTS_REVALIDATE_TIME,
            tags: [MOVEMENTS_CACHE_KEY, getMovementsCacheTag(userId)],
        }
    )

export function selectMovementForUpdate(supabaseClient: SbClient, userId: string, id: string) {
    return supabaseClient
        .from(DBTables.BANK_TRANSACTIONS)
        .select('id, merchant_key')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle<{ id: string; merchant_key: string }>()
}

export function selectMovementsForRecompute(supabaseClient: SbClient, userId: string) {
    return readAllPages((from, to) =>
        supabaseClient
            .from(DBTables.BANK_TRANSACTIONS)
            .select('id, merchant_key, category_id, category_source')
            .eq('user_id', userId)
            .order('id')
            .range(from, to)
            .overrideTypes<RecomputeRow[]>()
    )
}

type CategoryTarget = {
    categoryId: string | null
    categorySource: CategorySource | null
}

export function updateMovementCategoryById(
    supabaseClient: SbClient,
    userId: string,
    id: string,
    target: CategoryTarget
) {
    return supabaseClient
        .from(DBTables.BANK_TRANSACTIONS)
        .update({ category_id: target.categoryId, category_source: target.categorySource })
        .eq('id', id)
        .eq('user_id', userId)
}

/**
 * Sets the same category on many movements, in chunks so the `in (...)` filter stays short.
 * Stops at the first failing chunk and returns its error.
 *
 * @param supabaseClient
 * @param userId - Owner, filtered on top of RLS
 * @param ids - Movements to update
 * @param target - Category and source to write
 */
export async function updateMovementsCategory(
    supabaseClient: SbClient,
    userId: string,
    ids: string[],
    target: CategoryTarget
) {
    for (let start = 0; start < ids.length; start += UPDATE_CHUNK_SIZE) {
        const { error } = await supabaseClient
            .from(DBTables.BANK_TRANSACTIONS)
            .update({ category_id: target.categoryId, category_source: target.categorySource })
            .eq('user_id', userId)
            .in('id', ids.slice(start, start + UPDATE_CHUNK_SIZE))

        if (error) return { error }
    }

    return { error: null }
}
