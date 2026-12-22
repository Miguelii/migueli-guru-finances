import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import type { SbClient } from '@/_bff/common/db/types'
import { runQuery } from '@/_bff/common/db/run-query.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { getMovementsCacheTag } from '@/_bff/modules/money/money.constants'
import {
    selectMovementsForRecompute,
    selectRules,
    updateMovementsCategory,
} from '@/_bff/modules/money/money.repository'
import { recomputeCategories } from '@/lib/money/pick-category'

/**
 * Re-categorizes every non-manual movement of the user against the full rule set and writes
 * only the ones that change (one update per target category). Manual categories never change.
 * Returns how many movements changed.
 *
 * @param bd - Cookie-based client (RLS applies)
 * @param userId - Owner of the movements and the rules
 */
export const applyRules = Effect.fn('applyRules')(function* (bd: SbClient, userId: string) {
    const movements = yield* Effect.tryPromise({
        try: () => selectMovementsForRecompute(bd, userId),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_GET_QUERY }),
    })

    const rules = yield* runQuery(ErrorCode.MONEY_GET_QUERY, () => selectRules(bd, userId))

    const changes = recomputeCategories(
        movements.map((row) => ({
            id: row.id,
            merchantKey: row.merchant_key,
            categoryId: row.category_id,
            categorySource: row.category_source,
        })),
        (rules ?? []).map(({ pattern, category_id }) => ({ pattern, categoryId: category_id }))
    )

    const groups = new Map<
        string,
        {
            categoryId: string | null
            categorySource: (typeof changes)[number]['categorySource']
            ids: string[]
        }
    >()

    for (const { id, categoryId, categorySource } of changes) {
        const key = `${categoryId}|${categorySource}`
        const group = groups.get(key) ?? { categoryId, categorySource, ids: [] }
        group.ids.push(id)
        groups.set(key, group)
    }

    yield* Effect.forEach(groups.values(), ({ ids, ...target }) =>
        Effect.tryPromise({
            try: () => updateMovementsCategory(bd, userId, ids, target),
            catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
        }).pipe(
            Effect.flatMap(({ error }) =>
                error
                    ? Effect.fail(
                          new SbQueryError({
                              cause: error,
                              message: error.message,
                              error_hash: ErrorCode.MONEY_WRITE_QUERY,
                          })
                      )
                    : Effect.void
            )
        )
    )

    if (changes.length > 0) expireCacheTags(getMovementsCacheTag(userId))

    return changes.length
})
