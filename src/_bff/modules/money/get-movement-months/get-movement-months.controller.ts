import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { getMovementMonths } from '@/_bff/modules/money/get-movement-months/get-movement-months.service'

export const GET_MOVEMENT_MONTHS_PROTECTED_CONTROLLER = protectedProcedure.query(({ ctx }) =>
    runEffect(getMovementMonths(ctx.user.id), 'getMovementMonths', (error) =>
        Match.value(error).pipe(
            Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
            Match.exhaustive
        )
    )
)
