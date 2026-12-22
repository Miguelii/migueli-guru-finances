import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { getMovements } from '@/_bff/modules/money/get-movements/get-movements.service'
import { monthInputSchema } from '@/_bff/modules/money/money.dto'

export const GET_MOVEMENTS_PROTECTED_CONTROLLER = protectedProcedure
    .input(monthInputSchema)
    .query(({ ctx, input }) =>
        runEffect(getMovements(ctx.user.id, input.month), 'getMovements', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
