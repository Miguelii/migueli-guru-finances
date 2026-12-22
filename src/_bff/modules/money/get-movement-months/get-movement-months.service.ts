import { Effect } from 'effect'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { getMovementMonthsFn } from '@/_bff/modules/money/money.repository'

export const getMovementMonths = Effect.fn('getMovementMonths')(function* (userId: string) {
    const bd = yield* createMoneyClient()

    return yield* Effect.tryPromise({
        try: () => getMovementMonthsFn(bd, userId)(),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_GET_QUERY }),
    })
})
