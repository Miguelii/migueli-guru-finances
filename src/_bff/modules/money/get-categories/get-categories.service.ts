import { Effect } from 'effect'
import { runQuery } from '@/_bff/common/db/run-query.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { readCategories } from '@/_bff/modules/money/helpers/read-categories.helper'
import { readPlannedExpenses } from '@/_bff/modules/money/helpers/read-planned-expenses.helper'
import { toCategoriesWithUsage } from '@/_bff/modules/money/helpers/to-categories-with-usage.helper'
import {
    selectMovementCategoryIds,
    selectRuleCategoryIds,
} from '@/_bff/modules/money/money.repository'

export const getCategories = Effect.fn('getCategories')(function* (userId: string) {
    const bd = yield* createMoneyClient()

    const categories = yield* readCategories(bd, userId)

    const [movements, rules, planned] = yield* Effect.all(
        [
            Effect.tryPromise({
                try: () => selectMovementCategoryIds(bd, userId),
                catch: (cause) =>
                    new SbQueryError({ cause, error_hash: ErrorCode.MONEY_GET_QUERY }),
            }),
            runQuery(ErrorCode.MONEY_GET_QUERY, () => selectRuleCategoryIds(bd, userId)),
            readPlannedExpenses(bd, userId),
        ],
        { concurrency: 'unbounded' }
    )

    return toCategoriesWithUsage(categories, {
        movementCategoryIds: movements.map(({ category_id }) => category_id),
        ruleCategoryIds: (rules ?? []).map(({ category_id }) => category_id),
        plannedCategoryIds: planned.flatMap(({ categoryId }) => (categoryId ? [categoryId] : [])),
    })
})
