import 'server-only'

import { Effect } from 'effect'
import type { SbClient } from '@/_bff/common/db/types'
import { runQuery } from '@/_bff/common/db/run-query.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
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
import { isWrongPeriodError } from '@/_bff/modules/bank/helpers/is-wrong-period-error.helper'
import { getAccountTransactions } from '@/_bff/modules/bank/providers/enable-banking.provider'

/**
 * Reads the account's movements since the last stored one (or the full history window on the
 * first run) and stores the booked ones, categorized from the user's rules. Movements already
 * stored are skipped, so their category is never overwritten.
 *
 * @param supabaseClient - Service-role client
 * @param config - Enable Banking settings of the checking account
 * @param connection - The checking connection (id and owner)
 * @param accountUid - Authorized account to read
 * @param isUserPresent - True from the bank callback, false from the cron
 */
export const syncCheckingTransactions = Effect.fn('syncCheckingTransactions')(function* (
    supabaseClient: SbClient,
    config: EnableBankingConfig,
    connection: Pick<ActiveBankConnection, 'id' | 'user_id'>,
    accountUid: string,
    isUserPresent: boolean
) {
    const latest = yield* runQuery(ErrorCode.BANK_GET_QUERY, () =>
        selectLatestBookingDate(supabaseClient, connection.id)
    )

    const rules = yield* runQuery(ErrorCode.BANK_GET_QUERY, () =>
        selectUserRules(supabaseClient, connection.user_id)
    )

    const today = new Date().toISOString().slice(0, 10)
    const dateFrom = getTransactionsDateFrom(latest?.booking_date ?? null, today, isUserPresent)

    // Some banks serve fewer days of history than the window asked for: retry with the short one
    const transactions = yield* getAccountTransactions(config, accountUid, dateFrom).pipe(
        Effect.catchIf(isWrongPeriodError, (error) => {
            const fallbackDateFrom = getTransactionsDateFrom(null, today, false)

            if (fallbackDateFrom === dateFrom) return Effect.fail(error)

            Logger({
                level: 'warn',
                prefix: 'syncCheckingTransactions',
                message: 'bank refused the history window, retrying with a shorter one',
                metadata: { connectionId: connection.id, dateFrom, fallbackDateFrom },
            })

            return getAccountTransactions(config, accountUid, fallbackDateFrom)
        })
    )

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
        yield* runQuery(ErrorCode.BANK_UPDATE_QUERY, () => insertTransactions(supabaseClient, rows))
    }

    yield* runQuery(ErrorCode.BANK_UPDATE_QUERY, () =>
        markTransactionsSynced(supabaseClient, connection.id)
    )
})
