import { describe, expect, it } from 'vitest'
import { getTransactionsDateFrom } from '@/_bff/modules/bank/helpers/transactions-date-from.helper'

describe('getTransactionsDateFrom', () => {
    it('starts 7 days before the latest stored movement', () => {
        expect(getTransactionsDateFrom('2026-12-20', '2026-12-22', false)).toBe('2026-12-13')
    })

    it('asks for 730 days of history when nothing is stored and the user is present', () => {
        expect(getTransactionsDateFrom(null, '2026-12-22', true)).toBe('2024-12-22')
    })

    it('asks for at most 89 days when nothing is stored and nobody is present (cron retry)', () => {
        expect(getTransactionsDateFrom(null, '2026-12-22', false)).toBe('2026-09-24')
    })

    it('crosses month and year boundaries', () => {
        expect(getTransactionsDateFrom('2026-01-03', '2026-01-05', false)).toBe('2025-12-27')
    })
})
