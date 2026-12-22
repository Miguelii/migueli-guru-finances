import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createMoneyClient } from '@/_bff/modules/money/helpers/money-client.helper'
import { UNIQUE_VIOLATION_CODE, getCategoriesCacheTag } from '@/_bff/modules/money/money.constants'
import type { UpdateCategoryProps } from '@/_bff/modules/money/money.dto'
import { CategoryNameTakenError, CategoryNotFoundError } from '@/_bff/modules/money/money.errors'
import { updateCategoryById } from '@/_bff/modules/money/money.repository'

export const updateCategory = Effect.fn('updateCategory')(function* (
    userId: string,
    props: UpdateCategoryProps
) {
    const bd = yield* createMoneyClient()

    const { data, error } = yield* Effect.tryPromise({
        try: () => updateCategoryById(bd, userId, props),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.MONEY_WRITE_QUERY }),
    })

    if (error?.code === UNIQUE_VIOLATION_CODE) {
        return yield* new CategoryNameTakenError({
            cause: error,
            message: error.message,
            error_hash: ErrorCode.MONEY_CATEGORY_NAME_TAKEN,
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
        return yield* new CategoryNotFoundError({
            cause: { id: props.id },
            error_hash: ErrorCode.MONEY_CATEGORY_NOT_FOUND,
        })
    }

    expireCacheTags(getCategoriesCacheTag(userId))

    return data
})
