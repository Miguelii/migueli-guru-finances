import { describe, expect, it, vi } from 'vitest'
import { insertTransactions } from '@/_bff/modules/bank/bank.repository'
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
