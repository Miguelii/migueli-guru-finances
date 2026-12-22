import { Effect } from 'effect'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { getRulesByUserIdFn } from '@/_bff/modules/money/money.repository'
import type { CategoryRule } from '@/types/Money'

export const getRules = Effect.fn('getRules')(function* (userId: string) {
    const bd = yield* createMoneyClient()

    const rows = yield* Effect.tryPromise({
        try: () => getRulesByUserIdFn(bd, userId)(),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_GET_QUERY }),
    })

    return rows.map(
        ({ id, pattern, category_id }): CategoryRule => ({ id, pattern, categoryId: category_id })
    )
})
