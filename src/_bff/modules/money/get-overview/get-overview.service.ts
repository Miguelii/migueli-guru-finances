import { Effect } from 'effect'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { readCategories } from '@/_bff/modules/money/helpers/read-categories.helper'
import { toMovement } from '@/_bff/modules/money/helpers/to-movement.helper'
import { OVERVIEW_TREND_MONTHS } from '@/_bff/modules/money/money.constants'
import { getMovementsInRangeFn } from '@/_bff/modules/money/money.repository'
import { computeMonthlyTrend, computeMonthOverview } from '@/lib/money/month-overview'
import { getTrendMonths, monthRange } from '@/lib/money/month'

export const getOverview = Effect.fn('getOverview')(function* (userId: string, month: string) {
    const bd = yield* createMoneyClient()

    const categories = yield* readCategories(bd, userId)

    // One read covers the month and the months of the trend chart
    const trendMonths = getTrendMonths(month, OVERVIEW_TREND_MONTHS)
    const from = monthRange(trendMonths[0] ?? month).from
    const to = monthRange(month).to

    const rows = yield* Effect.tryPromise({
        try: () => getMovementsInRangeFn(bd, userId, from, to)(),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_GET_QUERY }),
    })

    const movements = rows.map((row) => toMovement(row))

    return {
        overview: computeMonthOverview(month, movements, categories),
        trend: computeMonthlyTrend(trendMonths, movements, categories),
        categories,
    }
})
