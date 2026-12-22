import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { updateMovementCategorySchema } from '@/_bff/modules/money/money.dto'
import { updateMovementCategory } from '@/_bff/modules/money/update-movement-category/update-movement-category.service'

export const UPDATE_MOVEMENT_CATEGORY_PROTECTED_CONTROLLER = protectedProcedure
    .input(updateMovementCategorySchema)
    .mutation(({ ctx, input }) =>
        runEffect(updateMovementCategory(ctx.user.id, input), 'updateMovementCategory', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('MovementNotFoundError', () => 'NOT_FOUND' as const),
                Match.tag('CategoryNotFoundError', () => 'NOT_FOUND' as const),
                Match.tag('RulePatternEmptyError', () => 'BAD_REQUEST' as const),
                Match.exhaustive
            )
        )
    )
