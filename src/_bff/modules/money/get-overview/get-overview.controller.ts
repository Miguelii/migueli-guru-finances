import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { getOverview } from '@/_bff/modules/money/get-overview/get-overview.service'
import { monthInputSchema } from '@/_bff/modules/money/money.dto'

export const GET_OVERVIEW_PROTECTED_CONTROLLER = protectedProcedure
    .input(monthInputSchema)
    .query(({ ctx, input }) =>
        runEffect(getOverview(ctx.user.id, input.month), 'getOverview', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
