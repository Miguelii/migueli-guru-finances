import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { runQuery } from '@/_bff/common/db/run-query.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { applyRules } from '@/_bff/modules/money/helpers/apply-rules.helper'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import {
    FOREIGN_KEY_VIOLATION_CODE,
    getCategoryRulesCacheTag,
    getMovementsCacheTag,
} from '@/_bff/modules/money/money.constants'
import type { UpdateMovementCategoryProps } from '@/_bff/modules/money/money.dto'
import {
    CategoryNotFoundError,
    MovementNotFoundError,
    RulePatternEmptyError,
} from '@/_bff/modules/money/money.errors'
import {
    selectMovementForUpdate,
    updateMovementCategoryById,
    upsertRule,
} from '@/_bff/modules/money/money.repository'
import { CategorySource } from '@/types/Money'

type WriteError = { code?: string; message: string }

// A category that does not exist (or is not the user's) breaks the foreign key
function failWrite(error: WriteError, categoryId: string | null) {
    return error.code === FOREIGN_KEY_VIOLATION_CODE
        ? Effect.fail(
              new CategoryNotFoundError({
                  cause: { categoryId },
                  error_hash: ErrorCode.MONEY_CATEGORY_NOT_FOUND,
              })
          )
        : Effect.fail(
              new SbQueryError({
                  cause: error,
                  message: error.message,
                  error_hash: ErrorCode.MONEY_WRITE_QUERY,
              })
          )
}

/**
 * Sets (or clears) a movement's category by hand. With `createRule` the merchant becomes a
 * rule and every non-manual movement is recomputed. Returns how many other movements changed.
 *
 * @param userId - Owner of the movement
 * @param props - Movement, new category (null clears it) and whether to learn a rule
 */
export const updateMovementCategory = Effect.fn('updateMovementCategory')(function* (
    userId: string,
    props: UpdateMovementCategoryProps
) {
    const { categoryId } = props
    const bd = yield* createMoneyClient()

    const movement = yield* runQuery(ErrorCode.MONEY_GET_QUERY, () =>
        selectMovementForUpdate(bd, userId, props.id)
    )

    if (!movement) {
        return yield* new MovementNotFoundError({
            cause: { id: props.id },
            error_hash: ErrorCode.MONEY_MOVEMENT_NOT_FOUND,
        })
    }

    const learnsRule = props.createRule && categoryId !== null

    // An empty key would turn the rule into one that matches every movement
    if (learnsRule && movement.merchant_key === '') {
        return yield* new RulePatternEmptyError({
            cause: { id: props.id },
            error_hash: ErrorCode.MONEY_RULE_PATTERN_EMPTY,
        })
    }

    const { error } = yield* Effect.tryPromise({
        try: () =>
            updateMovementCategoryById(bd, userId, props.id, {
                categoryId,
                // Also when clearing: a manual choice (even "no category") is never recomputed
                categorySource: CategorySource.Manual,
            }),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (error) return yield* failWrite(error, categoryId)

    if (!learnsRule) {
        expireCacheTags(getMovementsCacheTag(userId))
        return { updatedOthers: 0 }
    }

    const { error: ruleError } = yield* Effect.tryPromise({
        try: () => upsertRule(bd, userId, { pattern: movement.merchant_key, categoryId }),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (ruleError) return yield* failWrite(ruleError, categoryId)

    const updatedOthers = yield* applyRules(bd, userId)

    expireCacheTags(getCategoryRulesCacheTag(userId), getMovementsCacheTag(userId))

    return { updatedOthers }
})
