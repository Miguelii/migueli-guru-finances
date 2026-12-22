import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { CreateSbClientError, SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createDBServerClient } from '@/_bff/common/db/db.utils'
import type { SbClient } from '@/_bff/common/db/types'
import { BankPurpose } from '@/types/BankConnection'
import { getBankConnectionCacheTag } from '@/_bff/modules/bank/bank.constants'
import { selectUserConnection } from '@/_bff/modules/bank/bank.repository'
import { getEnableBankingConfig } from '@/_bff/modules/bank/helpers/enable-banking-config.helper'
import { syncBankBalance } from '@/_bff/modules/bank/helpers/sync-bank-balance.helper'
import { getMovementsCacheTag } from '@/_bff/modules/money/money.constants'
import {
    BankConnectionNotFoundError,
    BankNotConfiguredError,
} from '@/_bff/modules/bank/bank.errors'

const readConnection = Effect.fn('readUserConnection')(function* (
    bd: SbClient,
    userId: string,
    purpose: BankPurpose
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () => selectUserConnection(bd, userId, purpose),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.BANK_GET_QUERY }),
    })

    if (error) {
        return yield* new SbQueryError({
            cause: error,
            message: error.message,
            error_hash: ErrorCode.BANK_GET_QUERY,
        })
    }

    return data
})

// Manual sync: reads the balance (and the movements of the checking account) now instead of
// waiting for the cron. Counts against the bank's daily PSD2 quota. `syncBankBalance` never
// fails, so the outcome is the stored sync status
export const syncBankConnection = Effect.fn('syncBankConnection')(function* (
    userId: string,
    purpose: BankPurpose
) {
    const config = getEnableBankingConfig(purpose)

    if (!config) {
        return yield* new BankNotConfiguredError({
            cause: null,
            message: 'Enable Banking env vars are missing',
            error_hash: ErrorCode.BANK_NOT_CONFIGURED,
        })
    }

    const bd = yield* Effect.tryPromise({
        try: () => createDBServerClient(true),
        catch: (cause) => new CreateSbClientError({ cause, error_hash: ErrorCode.BANK_DB_CLIENT }),
    })

    const connection = yield* readConnection(bd, userId, purpose)

    if (!connection) {
        return yield* new BankConnectionNotFoundError({
            cause: null,
            message: 'The bank account is not connected',
            error_hash: ErrorCode.BANK_CONNECTION_NOT_FOUND,
        })
    }

    yield* syncBankBalance(bd, config, connection)

    expireCacheTags(getBankConnectionCacheTag(userId, purpose))

    if (purpose === BankPurpose.Checking) expireCacheTags(getMovementsCacheTag(userId))

    const synced = yield* readConnection(bd, userId, purpose)

    return { status: synced?.last_sync_status ?? null }
})
