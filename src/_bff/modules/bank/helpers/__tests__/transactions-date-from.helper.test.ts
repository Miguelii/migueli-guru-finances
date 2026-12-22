import { describe, expect, it } from 'vitest'
import { getTransactionsDateFrom } from '@/_bff/modules/bank/helpers/transactions-date-from.helper'

describe('getTransactionsDateFrom', () => {
    it('starts 7 days before the latest stored movement', () => {
        expect(getTransactionsDateFrom('2026-12-20', '2026-12-22')).toBe('2026-12-13')
    })

    it('asks for 730 days of history when nothing is stored yet', () => {
        expect(getTransactionsDateFrom(null, '2026-12-22')).toBe('2024-12-22')
    })

    it('crosses month and year boundaries', () => {
        expect(getTransactionsDateFrom('2026-01-03', '2026-01-05')).toBe('2025-12-27')
    })
})
