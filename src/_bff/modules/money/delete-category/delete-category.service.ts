import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { applyRules } from '@/_bff/modules/money/helpers/apply-rules.helper'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { readPlannedExpenses } from '@/_bff/modules/money/helpers/read-planned-expenses.helper'
import {
    getCategoriesCacheTag,
    getCategoryRulesCacheTag,
    getMovementsCacheTag,
} from '@/_bff/modules/money/money.constants'
import { CategoryInUseError, CategoryNotFoundError } from '@/_bff/modules/money/money.errors'
import { deleteCategoryById, releaseCategoryMovements } from '@/_bff/modules/money/money.repository'

// Movements fall back to uncategorized and the rules are removed (foreign keys), then the
// remaining rules run again over them. A category that planned monthly expenses still use
// cannot be deleted
export const deleteCategory = Effect.fn('deleteCategory')(function* (userId: string, id: string) {
    const bd = yield* createMoneyClient()

    const planned = yield* readPlannedExpenses(bd, userId)
    const usedBy = planned.filter(({ categoryId }) => categoryId === id)

    if (usedBy.length > 0) {
        return yield* new CategoryInUseError({
            cause: { plannedExpenses: usedBy.map(({ name }) => name) },
            error_hash: ErrorCode.MONEY_CATEGORY_IN_USE,
        })
    }

    // Movements the user set by hand to this category must not stay manual with no category
    const released = yield* Effect.tryPromise({
        try: () => releaseCategoryMovements(bd, userId, id),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (released.error) {
        return yield* new SbQueryError({
            cause: released.error,
            message: released.error.message,
            error_hash: ErrorCode.MONEY_WRITE_QUERY,
        })
    }

    const { data, error } = yield* Effect.tryPromise({
        try: () => deleteCategoryById(bd, userId, id),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (error) {
        return yield* new SbQueryError({
            cause: error,
            message: error.message,
            error_hash: ErrorCode.MONEY_WRITE_QUERY,
        })
    }

    if (!data) {
        return yield* new CategoryNotFoundError({
            cause: { id },
            error_hash: ErrorCode.MONEY_CATEGORY_NOT_FOUND,
        })
    }

    yield* applyRules(bd, userId)

    expireCacheTags(
        getCategoriesCacheTag(userId),
        getCategoryRulesCacheTag(userId),
        getMovementsCacheTag(userId)
    )
})
