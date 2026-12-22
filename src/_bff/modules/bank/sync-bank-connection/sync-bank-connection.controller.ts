import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { bankPurposeInputSchema } from '@/_bff/modules/bank/bank.dto'
import { BankPurpose } from '@/types/BankConnection'
import { runEffect } from '@/_bff/trpc/utils'
import { syncBankConnection } from '@/_bff/modules/bank/sync-bank-connection/sync-bank-connection.service'

export const SYNC_BANK_CONNECTION_PROTECTED_CONTROLLER = protectedProcedure
    .input(bankPurposeInputSchema)
    .mutation(({ ctx, input }) =>
        runEffect(
            syncBankConnection(ctx.user.id, input?.purpose ?? BankPurpose.EmergencyFund),
            'syncBankConnection',
            (error) =>
                Match.value(error).pipe(
                    Match.tag('BankNotConfiguredError', () => 'PRECONDITION_FAILED' as const),
                    Match.tag('BankConnectionNotFoundError', () => 'PRECONDITION_FAILED' as const),
                    Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                    Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                    Match.exhaustive
                )
        )
    )
