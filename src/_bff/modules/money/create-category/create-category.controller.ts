import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { createCategory } from '@/_bff/modules/money/create-category/create-category.service'
import { createCategorySchema } from '@/_bff/modules/money/money.dto'

export const CREATE_CATEGORY_PROTECTED_CONTROLLER = protectedProcedure
    .input(createCategorySchema)
    .mutation(({ ctx, input }) =>
        runEffect(createCategory(ctx.user.id, input), 'createCategory', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('CategoryNameTakenError', () => 'CONFLICT' as const),
                Match.exhaustive
            )
        )
    )
