import { Effect, Predicate, Result } from 'effect'
import { afterEach, describe, it, expect, vi } from 'vitest'
import {
    createSession,
    getAccountBalances,
    getAccountTransactions,
    getBankSession,
} from '@/_bff/modules/bank/providers/enable-banking.provider'
import type { EnableBankingConfig } from '@/_bff/modules/bank/helpers/enable-banking-config.helper'

vi.mock('server-only', () => ({}))
vi.mock('@/_bff/modules/bank/helpers/enable-banking-jwt.helper', () => ({
    signEnableBankingJwt: () => 'test.jwt.token',
}))

const config: EnableBankingConfig = {
    appId: 'app-id',
    privateKey: 'unused',
    aspspName: 'Test Bank',
    aspspCountry: 'DE',
    appUrl: 'https://wallet.test',
}

type MockJsonValue =
    | string
    | number
    | boolean
    | null
    | MockJsonValue[]
    | { readonly [key: string]: MockJsonValue }

const mockFetch = (status: number, body: string | MockJsonValue) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(Predicate.isString(body) ? body : (JSON.stringify(body) ?? 'null'), {
            status,
        })
    )

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(Effect.result(effect))

afterEach(() => {
    vi.restoreAllMocks()
})

describe('getAccountBalances', () => {
    it('should return the parsed balances and send the bearer token', async () => {
        const fetchSpy = mockFetch(200, {
            balances: [
                {
                    name: 'Booked',
                    balance_type: 'CLBD',
                    balance_amount: { amount: '1500.25', currency: 'EUR' },
                },
            ],
        })

        const result = await run(getAccountBalances(config, 'acc/1'))

        expect(Result.getOrThrow(result)).toEqual([
            { balance_type: 'CLBD', balance_amount: { amount: '1500.25', currency: 'EUR' } },
        ])
        expect(fetchSpy).toHaveBeenCalledWith(
            'https://api.enablebanking.com/accounts/acc%2F1/balances',
            expect.objectContaining({
                method: 'GET',
                headers: expect.objectContaining({ Authorization: 'Bearer test.jwt.token' }),
            })
        )
    })

    it('should fail with a consent error on 401', async () => {
        mockFetch(401, { error: 'UNAUTHORIZED' })

        const result = await run(getAccountBalances(config, 'acc'))

        expect(Result.isFailure(result) && result.failure._tag).toBe('EnableBankingConsentError')
    })

    it('should fail with a consent error when the error code mentions the session', async () => {
        mockFetch(422, { code: 'EXPIRED_SESSION' })

        const result = await run(getAccountBalances(config, 'acc'))

        expect(Result.isFailure(result) && result.failure._tag).toBe('EnableBankingConsentError')
    })

    it('should fail with a rate limit error on 429 without retrying', async () => {
        const fetchSpy = mockFetch(429, { code: 429, error: 'ASPSP_RATE_LIMIT_EXCEEDED' })

        const result = await run(getAccountBalances(config, 'acc'))

        expect(Result.isFailure(result) && result.failure._tag).toBe('EnableBankingRateLimitError')
        expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('should fail with a request error on other 4xx without retrying', async () => {
        const fetchSpy = mockFetch(400, { code: 'WRONG_REQUEST_PARAMETERS' })

        const result = await run(getAccountBalances(config, 'acc'))

        expect(Result.isFailure(result) && result.failure._tag).toBe('EnableBankingRequestError')
        expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('should fail with a request error on an unexpected response shape', async () => {
        mockFetch(200, { unexpected: true })

        const result = await run(getAccountBalances(config, 'acc'))

        expect(Result.isFailure(result) && result.failure._tag).toBe('EnableBankingRequestError')
    })
})

describe('createSession', () => {
    it('should POST the code and return the session', async () => {
        const fetchSpy = mockFetch(200, {
            session_id: 'session-1',
            accounts: [{ uid: 'account-1', name: 'Cash' }],
            access: { valid_until: '2026-12-25T00:00:00Z' },
        })

        const result = await run(createSession(config, 'auth-code'))

        expect(Result.getOrThrow(result)).toEqual({
            session_id: 'session-1',
            accounts: [{ uid: 'account-1' }],
            access: { valid_until: '2026-12-25T00:00:00Z' },
        })
        expect(fetchSpy).toHaveBeenCalledWith(
            'https://api.enablebanking.com/sessions',
            expect.objectContaining({ method: 'POST', body: JSON.stringify({ code: 'auth-code' }) })
        )
    })
})

describe('getAccountTransactions', () => {
    const booked = (reference: string) => ({
        entry_reference: reference,
        transaction_amount: { amount: '1.00', currency: 'EUR' },
        credit_debit_indicator: 'DBIT',
        status: 'BOOK',
        booking_date: '2026-10-02',
    })

    const mockPages = (...pages: MockJsonValue[]) => {
        const queue = [...pages]

        return vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
            const next = queue.shift() ?? { transactions: [] }
            return Promise.resolve(new Response(JSON.stringify(next), { status: 200 }))
        })
    }

    it('should follow the continuation key and send date_from', async () => {
        const fetchSpy = mockPages(
            { transactions: [booked('a')], continuation_key: 'k1' },
            { transactions: [booked('b')] }
        )

        const result = await run(getAccountTransactions(config, 'acc/1', '2026-10-01'))

        expect(Result.getOrThrow(result).map(({ entry_reference }) => entry_reference)).toEqual([
            'a',
            'b',
        ])
        expect(fetchSpy).toHaveBeenCalledTimes(2)
        expect(fetchSpy.mock.calls[0]?.[0]).toBe(
            'https://api.enablebanking.com/accounts/acc%2F1/transactions?date_from=2026-10-01'
        )
        expect(String(fetchSpy.mock.calls[1]?.[0])).toContain('continuation_key=k1')
    })

    it('should fail with a rate limit error on 429 without retrying', async () => {
        const fetchSpy = mockFetch(429, { code: 429, error: 'ASPSP_RATE_LIMIT_EXCEEDED' })

        const result = await run(getAccountTransactions(config, 'acc', '2026-10-01'))

        expect(Result.isFailure(result) && result.failure._tag).toBe('EnableBankingRateLimitError')
        expect(fetchSpy).toHaveBeenCalledTimes(1)
    })
})

describe('getBankSession', () => {
    it('should keep the fields it does not model so they can be logged', async () => {
        mockFetch(200, {
            status: 'AUTHORIZED',
            accounts: [],
            accounts_data: [],
            psu_type: 'personal',
        })

        const result = await run(getBankSession(config, 'session-1'))

        expect(Object.keys(Result.getOrThrow(result)).toSorted()).toEqual([
            'accounts',
            'accounts_data',
            'psu_type',
            'status',
        ])
    })

    it('should GET the session and return the accounts stored in it', async () => {
        const fetchSpy = mockFetch(200, {
            status: 'AUTHORIZED',
            accounts: ['account-1'],
            accounts_data: [{ uid: 'account-1', identification_hash: 'hash' }],
        })

        const result = await run(getBankSession(config, 'session 1'))

        expect(Result.getOrThrow(result)).toMatchObject({
            status: 'AUTHORIZED',
            accounts_data: [{ uid: 'account-1' }],
        })
        expect(fetchSpy).toHaveBeenCalledWith(
            'https://api.enablebanking.com/sessions/session%201',
            expect.objectContaining({ method: 'GET' })
        )
    })
})
