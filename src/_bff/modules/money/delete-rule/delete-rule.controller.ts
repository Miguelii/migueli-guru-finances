import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { deleteRule } from '@/_bff/modules/money/delete-rule/delete-rule.service'
import { deleteRuleSchema } from '@/_bff/modules/money/money.dto'

export const DELETE_RULE_PROTECTED_CONTROLLER = protectedProcedure
    .input(deleteRuleSchema)
    .mutation(({ ctx, input }) =>
        runEffect(deleteRule(ctx.user.id, input.id), 'deleteRule', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('RuleNotFoundError', () => 'NOT_FOUND' as const),
                Match.exhaustive
            )
        )
    )
