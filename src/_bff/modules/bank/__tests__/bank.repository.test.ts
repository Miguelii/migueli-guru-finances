import { describe, expect, it, vi } from 'vitest'
import { insertTransactions, selectUserConnection } from '@/_bff/modules/bank/bank.repository'
import { BankPurpose } from '@/types/BankConnection'
import type { NewTransactionRow } from '@/_bff/modules/bank/helpers/map-transaction.helper'

vi.mock('server-only', () => ({}))

describe('insertTransactions', () => {
    it('skips movements that already exist instead of overwriting them', async () => {
        const upsert = vi.fn().mockResolvedValue({ error: null })
        const from = vi.fn().mockReturnValue({ upsert })
        const rows: NewTransactionRow[] = []

        await insertTransactions({ from }, rows)

        expect(from).toHaveBeenCalledWith('bank_transactions')
        expect(upsert).toHaveBeenCalledWith(rows, {
            onConflict: 'connection_id,external_id',
            ignoreDuplicates: true,
        })
    })
})

describe('selectUserConnection', () => {
    it('reads only the connection of the user and purpose that has an authorized account', async () => {
        const calls: Array<[string, ...unknown[]]> = []
        const builder = {
            select: (...args: unknown[]) => (calls.push(['select', ...args]), builder),
            eq: (...args: unknown[]) => (calls.push(['eq', ...args]), builder),
            not: (...args: unknown[]) => (calls.push(['not', ...args]), builder),
            maybeSingle: () => ({
                overrideTypes: () => Promise.resolve({ data: null, error: null }),
            }),
        }
        const from = vi.fn().mockReturnValue(builder)

        await selectUserConnection({ from }, 'user-1', BankPurpose.Checking)

        expect(from).toHaveBeenCalledWith('bank_connections')
        expect(calls).toContainEqual(['eq', 'user_id', 'user-1'])
        expect(calls).toContainEqual(['eq', 'purpose', BankPurpose.Checking])
        expect(calls).toContainEqual(['not', 'account_uid', 'is', null])
    })
})
