import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { getCategories } from '@/_bff/modules/money/get-categories/get-categories.service'

export const GET_CATEGORIES_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getCategories(ctx.user.id), 'getCategories', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
