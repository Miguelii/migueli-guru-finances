import 'server-only'

import { Effect, Predicate, Schedule } from 'effect'
import { z } from 'zod'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { Logger } from '@/_bff/common/logger/logger'
import { ENABLE_BANKING_API_URL, MAX_TRANSACTION_PAGES } from '@/_bff/modules/bank/bank.constants'
import {
    type EnableBankingTransaction,
    transactionSchema,
} from '@/_bff/modules/bank/helpers/map-transaction.helper'
import type { EnableBankingConfig } from '@/_bff/modules/bank/helpers/enable-banking-config.helper'
import { signEnableBankingJwt } from '@/_bff/modules/bank/helpers/enable-banking-jwt.helper'
import {
    EnableBankingConsentError,
    EnableBankingRateLimitError,
    EnableBankingRequestError,
    EnableBankingUnavailableError,
} from '@/_bff/modules/bank/bank.errors'

const authorizationResponseSchema = z.object({ url: z.string().min(1) })

// Loose: the fields we do not model stay on the result so the callback can log its shape
const sessionResponseSchema = z.looseObject({
    session_id: z.string().min(1),
    accounts: z.array(
        z.object({ uid: z.string().min(1), cash_account_type: z.string().nullish() })
    ),
    access: z.object({ valid_until: z.string().min(1) }),
})

const getSessionResponseSchema = z.looseObject({
    status: z.string(),
    accounts_data: z.array(z.object({ uid: z.string().min(1) })),
})

const balancesResponseSchema = z.object({
    balances: z.array(
        z.object({
            balance_type: z.string(),
            balance_amount: z.object({ amount: z.string(), currency: z.string() }),
        })
    ),
})

const transactionsResponseSchema = z.object({
    transactions: z.array(transactionSchema),
    continuation_key: z.string().nullish(),
})

const errorBodySchema = z.object({
    code: z.string().optional(),
    error: z.string().optional(),
    error_code: z.string().optional(),
})

type EnableBankingError =
    | EnableBankingConsentError
    | EnableBankingRateLimitError
    | EnableBankingRequestError
    | EnableBankingUnavailableError

type RequestOptions<S extends z.ZodType> = {
    path: string
    schema: S
    errorHash: ErrorCode
    body?: object
}

const CONSENT_ERROR_STATUSES = new Set([401, 403])
const RATE_LIMIT_STATUS = 429
const CONSENT_ERROR_CODE_PATTERN = /SESSION|CONSENT/iu

/**
 * Same retry policy as the ticker price providers (~2s → ~4s, max 2 retries), applied
 * only to transient failures (network errors, 5xx).
 */
const retryPolicy = Schedule.max([
    Schedule.exponential('2 second').pipe(Schedule.jittered),
    Schedule.recurs(2),
])

/**
 * Whether a failed response means the PSD2 consent is no longer usable (expired,
 * revoked or closed session). Enable Banking forwards bank-specific codes, so besides
 * 401/403 any error code mentioning the session or consent counts.
 *
 * @param status - HTTP status of the failed response
 * @param body - Raw response body
 */
function isConsentFailure(status: number, body: string): boolean {
    if (CONSENT_ERROR_STATUSES.has(status)) return true

    try {
        const parsed = errorBodySchema.safeParse(JSON.parse(body))
        if (!parsed.success) return false

        const { code, error, error_code } = parsed.data
        return [code, error, error_code].some(
            (value) => value !== undefined && CONSENT_ERROR_CODE_PATTERN.test(value)
        )
    } catch {
        return false
    }
}

function requestEnableBanking<S extends z.ZodType>(
    config: EnableBankingConfig,
    { path, schema, errorHash, body }: RequestOptions<S>
): Effect.Effect<z.infer<S>, EnableBankingError> {
    return Effect.gen(function* () {
        const token = yield* Effect.try({
            try: () => signEnableBankingJwt(config.appId, config.privateKey),
            catch: (cause) =>
                new EnableBankingRequestError({
                    cause,
                    message: 'Invalid Enable Banking private key',
                    error_hash: errorHash,
                }),
        })

        const response = yield* Effect.tryPromise({
            try: (signal) =>
                fetch(`${ENABLE_BANKING_API_URL}${path}`, {
                    method: body ? 'POST' : 'GET',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: body ? JSON.stringify(body) : undefined,
                    cache: 'no-store',
                    signal,
                }),
            catch: (cause) => new EnableBankingUnavailableError({ cause, error_hash: errorHash }),
        })

        if (!response.ok) {
            const responseBody = yield* Effect.promise(() => response.text().catch(() => ''))
            const cause = { status: response.status, path, body: responseBody }

            if (response.status === RATE_LIMIT_STATUS) {
                return yield* new EnableBankingRateLimitError({ cause, error_hash: errorHash })
            }

            if (isConsentFailure(response.status, responseBody)) {
                return yield* new EnableBankingConsentError({ cause, error_hash: errorHash })
            }

            if (response.status >= 500) {
                return yield* new EnableBankingUnavailableError({ cause, error_hash: errorHash })
            }

            return yield* new EnableBankingRequestError({ cause, error_hash: errorHash })
        }

        const json = yield* Effect.tryPromise({
            try: () => response.json(),
            catch: (cause) => new EnableBankingRequestError({ cause, error_hash: errorHash }),
        })

        const parsed = schema.safeParse(json)

        if (!parsed.success) {
            return yield* new EnableBankingRequestError({
                cause: parsed.error,
                message: `Unexpected response shape for ${path}`,
                error_hash: errorHash,
            })
        }

        return parsed.data
    })
}

export function startAuthorization(
    config: EnableBankingConfig,
    props: { state: string; validUntil: string; redirectUrl: string }
) {
    return requestEnableBanking(config, {
        path: '/auth',
        schema: authorizationResponseSchema,
        errorHash: ErrorCode.BANK_AUTH_REQUEST,
        body: {
            access: { valid_until: props.validUntil },
            aspsp: { name: config.aspspName, country: config.aspspCountry },
            state: props.state,
            redirect_url: props.redirectUrl,
            psu_type: 'personal',
        },
    })
}

// Not retried: the authorization code is single-use
export function createSession(config: EnableBankingConfig, code: string) {
    return requestEnableBanking(config, {
        path: '/sessions',
        schema: sessionResponseSchema,
        errorHash: ErrorCode.BANK_SESSION_REQUEST,
        body: { code },
    })
}

export function getBankSession(config: EnableBankingConfig, sessionId: string) {
    return requestEnableBanking(config, {
        path: `/sessions/${encodeURIComponent(sessionId)}`,
        schema: getSessionResponseSchema,
        errorHash: ErrorCode.BANK_SESSION_REQUEST,
    })
}

export function getAccountBalances(config: EnableBankingConfig, accountUid: string) {
    return requestEnableBanking(config, {
        path: `/accounts/${encodeURIComponent(accountUid)}/balances`,
        schema: balancesResponseSchema,
        errorHash: ErrorCode.BANK_BALANCES_REQUEST,
    }).pipe(
        Effect.retry({
            schedule: retryPolicy,
            while: Predicate.isTagged('EnableBankingUnavailableError'),
        }),
        Effect.map(({ balances }) => balances)
    )
}

/**
 * Reads every page of booked and pending movements since `dateFrom`, following the bank's
 * `continuation_key`. Pages are retried on transient failures only (same policy as balances).
 *
 * @param config - Enable Banking settings of the account's bank
 * @param accountUid - Account to read
 * @param dateFrom - First day to read, `YYYY-MM-DD`
 */
export function getAccountTransactions(
    config: EnableBankingConfig,
    accountUid: string,
    dateFrom: string
) {
    const readPage = (continuationKey: string | null) => {
        const query = new URLSearchParams({ date_from: dateFrom })
        if (continuationKey) query.set('continuation_key', continuationKey)

        return requestEnableBanking(config, {
            path: `/accounts/${encodeURIComponent(accountUid)}/transactions?${query.toString()}`,
            schema: transactionsResponseSchema,
            errorHash: ErrorCode.BANK_TRANSACTIONS_REQUEST,
        }).pipe(
            Effect.retry({
                schedule: retryPolicy,
                while: Predicate.isTagged('EnableBankingUnavailableError'),
            })
        )
    }

    return Effect.gen(function* () {
        const transactions: EnableBankingTransaction[] = []
        let continuationKey: string | null = null

        for (let page = 0; page < MAX_TRANSACTION_PAGES; page += 1) {
            const response: z.infer<typeof transactionsResponseSchema> =
                yield* readPage(continuationKey)
            transactions.push(...response.transactions)
            continuationKey = response.continuation_key ?? null

            if (!continuationKey) break
        }

        // Older movements are never fetched: make the truncation visible in the logs
        if (continuationKey) {
            Logger({
                level: 'warn',
                prefix: 'getAccountTransactions',
                message: 'transactions page limit reached, older movements were not read',
                metadata: { pages: MAX_TRANSACTION_PAGES },
            })
        }

        return transactions
    })
}
