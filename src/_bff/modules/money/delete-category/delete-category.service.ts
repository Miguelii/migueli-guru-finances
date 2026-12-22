import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { readPlannedExpenses } from '@/_bff/modules/money/helpers/read-planned-expenses.helper'
import {
    getCategoriesCacheTag,
    getCategoryRulesCacheTag,
    getMovementsCacheTag,
} from '@/_bff/modules/money/money.constants'
import { CategoryInUseError, CategoryNotFoundError } from '@/_bff/modules/money/money.errors'
import { deleteCategoryById } from '@/_bff/modules/money/money.repository'

// Movements fall back to uncategorized and the rules are removed (foreign keys), but a category
// that planned monthly expenses still use cannot be deleted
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

    expireCacheTags(
        getCategoriesCacheTag(userId),
        getCategoryRulesCacheTag(userId),
        getMovementsCacheTag(userId)
    )
})
