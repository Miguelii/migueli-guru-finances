import { absurd } from 'effect/Function'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { bankPurposeInputSchema } from '@/_bff/modules/bank/bank.dto'
import { getBankConnection } from '@/_bff/modules/bank/get-bank-connection/get-bank-connection.service'
import { BankPurpose } from '@/types/BankConnection'

export const GET_BANK_CONNECTION_PROTECTED_CONTROLLER = protectedProcedure
    .input(bankPurposeInputSchema)
    .query(({ ctx, input }) =>
        // The service recovers from every failure (degraded card), so its error channel is
        // `never`: `absurd` stops compiling if a typed error is ever added without a mapping
        runEffect(
            getBankConnection(ctx.user.id, input?.purpose ?? BankPurpose.EmergencyFund),
            'getBankConnection',
            absurd
        )
    )
