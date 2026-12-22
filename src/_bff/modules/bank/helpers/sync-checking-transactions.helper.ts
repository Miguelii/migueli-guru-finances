import 'server-only'

import { Effect } from 'effect'
import type { SbClient } from '@/_bff/common/db/types'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'
import { Logger } from '@/_bff/common/logger/logger'
import {
    insertTransactions,
    markTransactionsSynced,
    selectLatestBookingDate,
    selectUserRules,
    type ActiveBankConnection,
} from '@/_bff/modules/bank/bank.repository'
import type { EnableBankingConfig } from '@/_bff/modules/bank/helpers/enable-banking-config.helper'
import {
    type NewTransactionRow,
    toTransactionRow,
} from '@/_bff/modules/bank/helpers/map-transaction.helper'
import { getTransactionsDateFrom } from '@/_bff/modules/bank/helpers/transactions-date-from.helper'
import { getAccountTransactions } from '@/_bff/modules/bank/providers/enable-banking.provider'

type QueryResult<T> = PromiseLike<{ data: T; error: { message: string } | null }>

// Same dual check as the services: the promise can reject and the result can carry an error
function query<T>(errorHash: ErrorCode, run: () => QueryResult<T>) {
    return Effect.tryPromise({
        try: run,
        catch: (cause) => new SbQueryError({ cause, error_hash: errorHash }),
    }).pipe(
        Effect.flatMap(({ data, error }) =>
            error
                ? Effect.fail(
                      new SbQueryError({
                          cause: error,
                          message: error.message,
                          error_hash: errorHash,
                      })
                  )
                : Effect.succeed(data)
        )
    )
}

/**
 * Reads the account's movements since the last stored one (or the full history window on the
 * first run) and stores the booked ones, categorized from the user's rules. Movements already
 * stored are skipped, so their category is never overwritten.
 *
 * @param supabaseClient - Service-role client
 * @param config - Enable Banking settings of the checking account
 * @param connection - The checking connection (id and owner)
 * @param accountUid - Authorized account to read
 */
export const syncCheckingTransactions = Effect.fn('syncCheckingTransactions')(function* (
    supabaseClient: SbClient,
    config: EnableBankingConfig,
    connection: Pick<ActiveBankConnection, 'id' | 'user_id'>,
    accountUid: string
) {
    const latest = yield* query(ErrorCode.BANK_GET_QUERY, () =>
        selectLatestBookingDate(supabaseClient, connection.id)
    )

    const rules = yield* query(ErrorCode.BANK_GET_QUERY, () =>
        selectUserRules(supabaseClient, connection.user_id)
    )

    const today = new Date().toISOString().slice(0, 10)
    const dateFrom = getTransactionsDateFrom(latest?.booking_date ?? null, today)

    const transactions = yield* getAccountTransactions(config, accountUid, dateFrom)

    const mappingContext = {
        userId: connection.user_id,
        connectionId: connection.id,
        rules: (rules ?? []).map(({ pattern, category_id }) => ({
            pattern,
            categoryId: category_id,
        })),
    }

    const rows = transactions.flatMap((transaction): NewTransactionRow[] => {
        const row = toTransactionRow(transaction, mappingContext)
        return row ? [row] : []
    })

    const withoutBankId = transactions.filter(
        ({ entry_reference, transaction_id }) => !entry_reference && !transaction_id
    ).length

    if (withoutBankId > 0) {
        Logger({
            level: 'warn',
            prefix: 'syncCheckingTransactions',
            message: 'movements without a bank reference use a content hash as id',
            metadata: { connectionId: connection.id, count: withoutBankId },
        })
    }

    if (rows.length > 0) {
        yield* query(ErrorCode.BANK_UPDATE_QUERY, () => insertTransactions(supabaseClient, rows))
    }

    yield* query(ErrorCode.BANK_UPDATE_QUERY, () =>
        markTransactionsSynced(supabaseClient, connection.id)
    )
})
