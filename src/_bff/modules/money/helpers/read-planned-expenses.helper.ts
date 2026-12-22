import { ErrorCode } from '@/_bff/common/errors/error-codes'
import type { SbClient } from '@/_bff/common/db/types'
import { runQuery } from '@/_bff/common/db/run-query.helper'
import { plannedExpensesSchema } from '@/_bff/modules/money/money.dto'
import { selectPlannedExpensesJson } from '@/_bff/modules/money/money.repository'
import { Effect } from 'effect'

// Name and category of the user's planned monthly expenses (uncached, read before a delete)
export const readPlannedExpenses = Effect.fn('readPlannedExpenses')(function* (
    bd: SbClient,
    userId: string
) {
    const data = yield* runQuery(ErrorCode.MONEY_GET_QUERY, () =>
        selectPlannedExpensesJson(bd, userId)
    )

    return plannedExpensesSchema.parse(data?.monthly_expenses ?? [])
})
