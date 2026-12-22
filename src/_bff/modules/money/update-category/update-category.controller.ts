import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { updateCategorySchema } from '@/_bff/modules/money/money.dto'
import { updateCategory } from '@/_bff/modules/money/update-category/update-category.service'

export const UPDATE_CATEGORY_PROTECTED_CONTROLLER = protectedProcedure
    .input(updateCategorySchema)
    .mutation(({ ctx, input }) =>
        runEffect(updateCategory(ctx.user.id, input), 'updateCategory', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('CategoryNameTakenError', () => 'CONFLICT' as const),
                Match.tag('CategoryNotFoundError', () => 'NOT_FOUND' as const),
                Match.exhaustive
            )
        )
    )
