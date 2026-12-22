import { Effect } from 'effect'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { toMovement } from '@/_bff/modules/money/helpers/to-movement.helper'
import { getMovementsInRangeFn } from '@/_bff/modules/money/money.repository'
import { monthRange } from '@/lib/money/month'

export const getMovements = Effect.fn('getMovements')(function* (userId: string, month: string) {
    const bd = yield* createMoneyClient()
    const { from, to } = monthRange(month)

    const rows = yield* Effect.tryPromise({
        try: () => getMovementsInRangeFn(bd, userId, from, to)(),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_GET_QUERY }),
    })

    return rows.map((row) => toMovement(row))
})
