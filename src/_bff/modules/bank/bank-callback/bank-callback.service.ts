import { Effect } from 'effect'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'
import { type NextRequest, NextResponse } from 'next/server'
import {
    HOME_PAGE_PATH,
    MONEY_EMERGENCY_FUND_ROUTE_PATH,
    MONEY_OVERVIEW_ROUTE_PATH,
} from '@/lib/constants'
import { BankPurpose } from '@/types/BankConnection'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { CreateSbClientError, SbQueryError } from '@/_bff/common/errors/shared.errors'
import { createDBServerClient } from '@/_bff/common/db/db.utils'
import { Logger } from '@/_bff/common/logger/logger'
import { getSession } from '@/_bff/modules/auth/helpers/get-session.helper'
import type { SbClient } from '@/_bff/common/db/types'
import {
    type EnableBankingConfig,
    getEnableBankingConfig,
} from '@/_bff/modules/bank/helpers/enable-banking-config.helper'
import { getBankConnectionCacheTag } from '@/_bff/modules/bank/bank.constants'
import { syncBankBalance } from '@/_bff/modules/bank/helpers/sync-bank-balance.helper'
import {
    createSession,
    getBankSession,
} from '@/_bff/modules/bank/providers/enable-banking.provider'
import { getMovementsCacheTag } from '@/_bff/modules/money/money.constants'
import { pickAccount } from '@/_bff/modules/bank/helpers/pick-account.helper'
import {
    type ActiveBankConnection,
    findConnectionByPendingState,
    saveBankSession,
} from '@/_bff/modules/bank/bank.repository'
import {
    BankAccountNotFoundError,
    BankNotConfiguredError,
    InvalidBankStateError,
} from '@/_bff/modules/bank/bank.errors'

const BANK_RESULT_PARAM = 'bank'

const PURPOSE_REDIRECT_PATH = {
    [BankPurpose.EmergencyFund]: MONEY_EMERGENCY_FUND_ROUTE_PATH,
    [BankPurpose.Checking]: MONEY_OVERVIEW_ROUTE_PATH,
} as const satisfies Record<BankPurpose, string>

function redirectAfterBank(
    request: NextRequest,
    purpose: BankPurpose,
    result: 'connected' | 'error'
) {
    const url = new URL(PURPOSE_REDIRECT_PATH[purpose], request.url)
    url.searchParams.set(BANK_RESULT_PARAM, result)
    return NextResponse.redirect(url)
}

type ConnectSessionProps = {
    bd: SbClient
    config: EnableBankingConfig
    userId: string
    code: string
    connection: ActiveBankConnection
}

const connectBankSession = Effect.fn('connectBankSession')(function* ({
    bd,
    config,
    userId,
    code,
    connection,
}: ConnectSessionProps) {
    const createdSession = yield* createSession(config, code)

    // Some banks return the accounts only on the stored session, not on the creation response
    const storedSession =
        createdSession.accounts.length > 0
            ? null
            : yield* getBankSession(config, createdSession.session_id)
    // Shape only (field names, counts, account types): never the ids or the account numbers
    Logger({
        level: 'info',
        prefix: 'bankCallback',
        message: 'bank session response',
        metadata: {
            purpose: connection.purpose,
            createdFields: Object.keys(createdSession).join(','),
            createdAccounts: createdSession.accounts.length,
            createdAccountTypes: createdSession.accounts
                .map(({ cash_account_type }) => cash_account_type ?? 'none')
                .join(','),
            storedFields: storedSession ? Object.keys(storedSession).join(',') : null,
            storedStatus: storedSession?.status ?? null,
            storedAccounts: storedSession?.accounts_data.length ?? null,
        },
        userId,
    })

    const accounts = storedSession?.accounts_data ?? createdSession.accounts
    const session = { ...createdSession, accounts }

    if (accounts.length === 0) {
        Logger({
            level: 'warn',
            prefix: 'bankCallback',
            message: 'authorized session has no accounts',
            metadata: { purpose: connection.purpose, sessionStatus: storedSession?.status ?? null },
            userId,
        })
    }

    if (session.accounts.length > 1) {
        Logger({
            level: 'warn',
            prefix: 'bankCallback',
            message: 'consent covers several accounts, tracking the current account',
            metadata: { accounts: session.accounts.length, purpose: connection.purpose },
            userId,
        })
    }

    const account = pickAccount(session.accounts)

    if (!account) {
        return yield* new BankAccountNotFoundError({
            cause: null,
            message: 'The authorized session has no accounts',
            error_hash: ErrorCode.BANK_NO_ACCOUNT,
        })
    }

    const { error: saveError } = yield* Effect.tryPromise({
        try: () =>
            saveBankSession(bd, connection.id, {
                sessionId: session.session_id,
                accountUid: account.uid,
                consentValidUntil: session.access.valid_until,
            }),
        catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.BANK_UPDATE_QUERY }),
    })

    if (saveError) {
        return yield* new SbQueryError({
            cause: saveError,
            message: saveError.message,
            error_hash: ErrorCode.BANK_UPDATE_QUERY,
        })
    }

    yield* syncBankBalance(
        bd,
        config,
        {
            ...connection,
            account_uid: account.uid,
            consent_valid_until: session.access.valid_until,
        },
        true
    )

    expireCacheTags(getBankConnectionCacheTag(userId, connection.purpose))

    if (connection.purpose === BankPurpose.Checking) {
        expireCacheTags(getMovementsCacheTag(userId))
    }
})

export const bankCallback = Effect.fn('bankCallback')(
    function* (request: NextRequest) {
        const user = yield* getSession()

        if (!user) return NextResponse.redirect(new URL(HOME_PAGE_PATH, request.url))

        const { searchParams } = request.nextUrl
        const code = searchParams.get('code')
        const state = searchParams.get('state')

        // Enable Banking redirects with `error` when the user cancels or the bank refuses
        if (searchParams.has('error') || !code || !state) {
            return yield* new InvalidBankStateError({
                cause: { error: searchParams.get('error'), hasCode: Boolean(code) },
                message: searchParams.get('error_description') ?? 'Missing code or state',
                error_hash: ErrorCode.BANK_INVALID_STATE,
            })
        }

        const bd = yield* Effect.tryPromise({
            try: () => createDBServerClient(true),
            catch: (cause) =>
                new CreateSbClientError({ cause, error_hash: ErrorCode.BANK_DB_CLIENT }),
        })

        const { data: connection, error: findError } = yield* Effect.tryPromise({
            try: () => findConnectionByPendingState(bd, user.id, state),
            catch: (cause) => new SbQueryError({ cause, error_hash: ErrorCode.BANK_GET_QUERY }),
        })

        if (findError) {
            return yield* new SbQueryError({
                cause: findError,
                message: findError.message,
                error_hash: ErrorCode.BANK_GET_QUERY,
            })
        }

        if (!connection) {
            return yield* new InvalidBankStateError({
                cause: null,
                message: 'Unknown or already used state',
                error_hash: ErrorCode.BANK_INVALID_STATE,
            })
        }

        // The purpose lives on the connection row, so it is only known from here on
        const config = getEnableBankingConfig(connection.purpose)

        if (!config) {
            return yield* new BankNotConfiguredError({
                cause: null,
                error_hash: ErrorCode.BANK_NOT_CONFIGURED,
            })
        }

        return yield* connectBankSession({ bd, config, userId: user.id, code, connection }).pipe(
            Effect.map(() => redirectAfterBank(request, connection.purpose, 'connected')),
            Effect.catch((error) => {
                Logger({
                    level: 'error',
                    prefix: 'bankCallback',
                    message: `${error._tag} failed`,
                    error,
                })
                return Effect.succeed(redirectAfterBank(request, connection.purpose, 'error'))
            })
        )
    },
    (effect, request) =>
        effect.pipe(
            Effect.catch((error) => {
                Logger({
                    level: 'error',
                    prefix: 'bankCallback',
                    message: `${error._tag} failed`,
                    error,
                })
                // The purpose is unknown before the connection is found
                return Effect.succeed(
                    redirectAfterBank(request, BankPurpose.EmergencyFund, 'error')
                )
            })
        )
)
