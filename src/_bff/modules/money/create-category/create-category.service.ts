import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { UNIQUE_VIOLATION_CODE, getCategoriesCacheTag } from '@/_bff/modules/money/money.constants'
import type { CreateCategoryProps } from '@/_bff/modules/money/money.dto'
import { CategoryNameTakenError } from '@/_bff/modules/money/money.errors'
import { insertCategory } from '@/_bff/modules/money/money.repository'

export const createCategory = Effect.fn('createCategory')(function* (
    userId: string,
    props: CreateCategoryProps
) {
    const bd = yield* createMoneyClient()

    const { data, error } = yield* Effect.tryPromise({
        try: () => insertCategory(bd, userId, props),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (error?.code === UNIQUE_VIOLATION_CODE) {
        return yield* new CategoryNameTakenError({
            cause: error,
            message: error.message,
            error_hash: ErrorCode.MONEY_CATEGORY_NAME_TAKEN,
        })
    }

    if (error || !data) {
        return yield* new SbQueryError({
            cause: error,
            message: error?.message,
            error_hash: ErrorCode.MONEY_WRITE_QUERY,
        })
    }

    expireCacheTags(getCategoriesCacheTag(userId))

    return data
})
