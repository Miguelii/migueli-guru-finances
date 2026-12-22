import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { updateRuleSchema } from '@/_bff/modules/money/money.dto'
import { updateRule } from '@/_bff/modules/money/update-rule/update-rule.service'

export const UPDATE_RULE_PROTECTED_CONTROLLER = protectedProcedure
    .input(updateRuleSchema)
    .mutation(({ ctx, input }) =>
        runEffect(updateRule(ctx.user.id, input), 'updateRule', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('RulePatternEmptyError', () => 'BAD_REQUEST' as const),
                Match.tag('RulePatternTakenError', () => 'CONFLICT' as const),
                Match.tag('CategoryNotFoundError', () => 'NOT_FOUND' as const),
                Match.tag('RuleNotFoundError', () => 'NOT_FOUND' as const),
                Match.exhaustive
            )
        )
    )
