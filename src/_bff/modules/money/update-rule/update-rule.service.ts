import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { applyRules } from '@/_bff/modules/money/helpers/apply-rules.helper'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import {
    FOREIGN_KEY_VIOLATION_CODE,
    UNIQUE_VIOLATION_CODE,
    getCategoryRulesCacheTag,
} from '@/_bff/modules/money/money.constants'
import type { UpdateRuleProps } from '@/_bff/modules/money/money.dto'
import {
    CategoryNotFoundError,
    RuleNotFoundError,
    RulePatternEmptyError,
    RulePatternTakenError,
} from '@/_bff/modules/money/money.errors'
import { updateRuleById } from '@/_bff/modules/money/money.repository'
import { toMerchantKey } from '@/lib/money/merchant-key'

export const updateRule = Effect.fn('updateRule')(function* (
    userId: string,
    props: UpdateRuleProps
) {
    // The pattern is stored normalized, like the merchant keys it is matched against
    const pattern = toMerchantKey(props.pattern, null)

    if (pattern === '') {
        return yield* new RulePatternEmptyError({
            cause: { pattern: props.pattern },
            error_hash: ErrorCode.MONEY_RULE_PATTERN_EMPTY,
        })
    }

    const bd = yield* createMoneyClient()

    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            updateRuleById(bd, userId, { id: props.id, pattern, categoryId: props.categoryId }),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (error?.code === UNIQUE_VIOLATION_CODE) {
        return yield* new RulePatternTakenError({
            cause: error,
            message: error.message,
            error_hash: ErrorCode.MONEY_RULE_PATTERN_TAKEN,
        })
    }

    if (error?.code === FOREIGN_KEY_VIOLATION_CODE) {
        return yield* new CategoryNotFoundError({
            cause: error,
            error_hash: ErrorCode.MONEY_CATEGORY_NOT_FOUND,
        })
    }

    if (error) {
        return yield* new SbQueryError({
            cause: error,
            message: error.message,
            error_hash: ErrorCode.MONEY_WRITE_QUERY,
        })
    }

    if (!data) {
        return yield* new RuleNotFoundError({
            cause: { id: props.id },
            error_hash: ErrorCode.MONEY_RULE_NOT_FOUND,
        })
    }

    const updated = yield* applyRules(bd, userId)

    expireCacheTags(getCategoryRulesCacheTag(userId))

    return { updated }
})
