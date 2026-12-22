import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import type { SbClient } from '@/_bff/common/db/types'
import { runQuery } from '@/_bff/common/db/run-query.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import {
    DEFAULT_CATEGORIES,
    UNIQUE_VIOLATION_CODE,
    getCategoriesCacheTag,
} from '@/_bff/modules/money/money.constants'
import {
    getCategoriesByUserIdFn,
    insertCategories,
    selectCategories,
} from '@/_bff/modules/money/money.repository'
import type { Category } from '@/types/Money'

// Inserts the default categories of a user that has none. A concurrent first read may insert
// them first: the unique name index then rejects this insert, which is fine.
const ensureDefaultCategories = Effect.fn('ensureDefaultCategories')(function* (
    bd: SbClient,
    userId: string
) {
    const { error } = yield* Effect.tryPromise({
        try: () =>
            insertCategories(
                bd,
                userId,
                DEFAULT_CATEGORIES.map(({ legacyKey, ...category }) => ({
                    ...category,
                    legacy_key: legacyKey,
                }))
            ),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (error && error.code !== UNIQUE_VIOLATION_CODE) {
        return yield* new SbQueryError({
            cause: error,
            message: error.message,
            error_hash: ErrorCode.MONEY_WRITE_QUERY,
        })
    }

    expireCacheTags(getCategoriesCacheTag(userId))
})

/**
 * The user's categories (cached). A user with none yet gets the default list seeded first.
 *
 * @param bd - Cookie-based client
 * @param userId - Owner of the categories
 */
export const readCategories = Effect.fn('readCategories')(function* (bd: SbClient, userId: string) {
    const cached = yield* Effect.tryPromise({
        try: () => getCategoriesByUserIdFn(bd, userId)(),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_GET_QUERY }),
    })

    if (cached.length > 0) return cached satisfies Category[]

    yield* ensureDefaultCategories(bd, userId)

    const seeded = yield* runQuery(ErrorCode.MONEY_GET_QUERY, () => selectCategories(bd, userId))

    return seeded ?? []
})
