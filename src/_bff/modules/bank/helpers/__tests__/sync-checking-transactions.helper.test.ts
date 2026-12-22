import { Effect, Result } from 'effect'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SbClient } from '@/_bff/common/db/types'
import type { EnableBankingConfig } from '@/_bff/modules/bank/helpers/enable-banking-config.helper'
import { syncCheckingTransactions } from '@/_bff/modules/bank/helpers/sync-checking-transactions.helper'
import type { EnableBankingTransaction } from '@/_bff/modules/bank/helpers/map-transaction.helper'
import { getAccountTransactions } from '@/_bff/modules/bank/providers/enable-banking.provider'

const repository = vi.hoisted(() => ({
    selectLatestBookingDate: vi.fn(),
    selectUserRules: vi.fn(),
    insertTransactions: vi.fn(),
    markTransactionsSynced: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/_bff/common/logger/logger', () => ({ Logger: vi.fn() }))
vi.mock('@/_bff/modules/bank/bank.repository', () => repository)
vi.mock('@/_bff/modules/bank/providers/enable-banking.provider', () => ({
    getAccountTransactions: vi.fn(),
}))

// SAFETY: the repository and the provider are mocked, so the client and the config are never read
const client = {} as SbClient
// SAFETY: see above
const config = {} as EnableBankingConfig
const connection = { id: 'conn-1', user_id: 'user-1' }

const tx = (overrides: Partial<EnableBankingTransaction> = {}): EnableBankingTransaction => ({
    entry_reference: 'ref-1',
    transaction_amount: { amount: '12.50', currency: 'EUR' },
    credit_debit_indicator: 'DBIT',
    status: 'BOOK',
    booking_date: '2026-12-01',
    creditor: { name: 'CONTINENTE MODELO 1234' },
    ...overrides,
})

const ok = <T>(data: T) => Promise.resolve({ data, error: null })

beforeEach(() => {
    vi.resetAllMocks()
    repository.selectLatestBookingDate.mockReturnValue(ok(null))
    repository.selectUserRules.mockReturnValue(ok([]))
    repository.insertTransactions.mockReturnValue(ok(null))
    repository.markTransactionsSynced.mockReturnValue(ok(null))
    vi.mocked(getAccountTransactions).mockReturnValue(Effect.succeed([]))
})

const run = () =>
    Effect.runPromise(
        Effect.result(syncCheckingTransactions(client, config, connection, 'acc-1', false))
    )

describe('syncCheckingTransactions', () => {
    it('inserts only booked movements, categorized from the user rules', async () => {
        repository.selectUserRules.mockReturnValue(
            ok([{ pattern: 'continente', category_id: 'food' }])
        )
        vi.mocked(getAccountTransactions).mockReturnValue(
            Effect.succeed([tx(), tx({ entry_reference: 'ref-2', status: 'PDNG' })])
        )

        await run()

        expect(repository.insertTransactions).toHaveBeenCalledWith(client, [
            expect.objectContaining({
                external_id: 'ref-1',
                amount: -12.5,
                category_id: 'food',
                category_source: 'RULE',
            }),
        ])
    })

    it('asks the bank for movements since the overlap window', async () => {
        repository.selectLatestBookingDate.mockReturnValue(ok({ booking_date: '2026-12-20' }))

        await run()

        expect(getAccountTransactions).toHaveBeenCalledWith(config, 'acc-1', '2026-12-13')
    })

    it('marks the sync as done after the insert', async () => {
        vi.mocked(getAccountTransactions).mockReturnValue(Effect.succeed([tx()]))

        await run()

        const insertOrder = repository.insertTransactions.mock.invocationCallOrder[0] ?? 0
        const markOrder = repository.markTransactionsSynced.mock.invocationCallOrder[0] ?? 0

        expect(markOrder).toBeGreaterThan(insertOrder)
    })

    it('inserts nothing but still marks the sync when there are no movements', async () => {
        await run()

        expect(repository.insertTransactions).not.toHaveBeenCalled()
        expect(repository.markTransactionsSynced).toHaveBeenCalledWith(client, 'conn-1')
    })

    it('does not mark the sync when the insert fails', async () => {
        vi.mocked(getAccountTransactions).mockReturnValue(Effect.succeed([tx()]))
        repository.insertTransactions.mockReturnValue(
            Promise.resolve({ data: null, error: { message: 'boom' } })
        )

        const result = await run()

        expect(Result.isFailure(result)).toBe(true)
        expect(repository.markTransactionsSynced).not.toHaveBeenCalled()
    })
})
