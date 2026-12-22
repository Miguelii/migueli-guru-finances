import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { deleteCategory } from '@/_bff/modules/money/delete-category/delete-category.service'
import { deleteCategorySchema } from '@/_bff/modules/money/money.dto'

export const DELETE_CATEGORY_PROTECTED_CONTROLLER = protectedProcedure
    .input(deleteCategorySchema)
    .mutation(({ ctx, input }) =>
        runEffect(deleteCategory(ctx.user.id, input.id), 'deleteCategory', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('CategoryInUseError', () => 'CONFLICT' as const),
                Match.tag('CategoryNotFoundError', () => 'NOT_FOUND' as const),
                Match.exhaustive
            )
        )
    )
