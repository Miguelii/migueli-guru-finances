import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { applyRules } from '@/_bff/modules/money/helpers/apply-rules.helper'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { getCategoryRulesCacheTag } from '@/_bff/modules/money/money.constants'
import { RuleNotFoundError } from '@/_bff/modules/money/money.errors'
import { deleteRuleById } from '@/_bff/modules/money/money.repository'

export const deleteRule = Effect.fn('deleteRule')(function* (userId: string, id: string) {
    const bd = yield* createMoneyClient()

    const { data, error } = yield* Effect.tryPromise({
        try: () => deleteRuleById(bd, userId, id),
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
        return yield* new RuleNotFoundError({
            cause: { id },
            error_hash: ErrorCode.MONEY_RULE_NOT_FOUND,
        })
    }

    // Movements the rule categorized go back to uncategorized (or to another matching rule)
    const updated = yield* applyRules(bd, userId)

    expireCacheTags(getCategoryRulesCacheTag(userId))

    return { updated }
})
