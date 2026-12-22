import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { getRules } from '@/_bff/modules/money/get-rules/get-rules.service'

export const GET_RULES_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getRules(ctx.user.id), 'getRules', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
