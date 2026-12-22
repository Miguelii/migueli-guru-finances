import { describe, expect, it } from 'vitest'
import {
    type EnableBankingTransaction,
    toExternalId,
    toTransactionRow,
} from '@/_bff/modules/bank/helpers/map-transaction.helper'
import { CategorySource } from '@/types/Money'

const ctx = { userId: 'user-1', connectionId: 'conn-1', rules: [] }

const raw = (overrides: Partial<EnableBankingTransaction> = {}): EnableBankingTransaction => ({
    entry_reference: 'ref-1',
    transaction_amount: { amount: '12.50', currency: 'EUR' },
    credit_debit_indicator: 'DBIT',
    status: 'BOOK',
    booking_date: '2026-12-01',
    creditor: { name: 'CONTINENTE MODELO 1234' },
    remittance_information: ['COMPRA', 'CARTAO 1234'],
    ...overrides,
})

describe('toTransactionRow', () => {
    it('stores a debit as a negative amount', () => {
        expect(toTransactionRow(raw(), ctx)?.amount).toBe(-12.5)
    })

    it('stores a debit sent with a negative amount as a negative amount', () => {
        const row = toTransactionRow(
            raw({ transaction_amount: { amount: '-12.50', currency: 'EUR' } }),
            ctx
        )

        expect(row?.amount).toBe(-12.5)
    })

    it('stores a credit as a positive amount', () => {
        const row = toTransactionRow(
            raw({
                credit_debit_indicator: 'CRDT',
                transaction_amount: { amount: '1000.00', currency: 'EUR' },
            }),
            ctx
        )

        expect(row?.amount).toBe(1000)
    })

    it('skips transactions that are not booked', () => {
        expect(toTransactionRow(raw({ status: 'PDNG' }), ctx)).toBeNull()
    })

    it('skips transactions without any date', () => {
        expect(toTransactionRow(raw({ booking_date: undefined }), ctx)).toBeNull()
    })

    it('uses the creditor as counterparty for a debit and the debtor for a credit', () => {
        expect(toTransactionRow(raw(), ctx)?.counterparty).toBe('CONTINENTE MODELO 1234')

        const credit = toTransactionRow(
            raw({ credit_debit_indicator: 'CRDT', debtor: { name: 'ACME LDA' } }),
            ctx
        )

        expect(credit?.counterparty).toBe('ACME LDA')
    })

    it('joins the remittance information as description', () => {
        expect(toTransactionRow(raw(), ctx)?.description).toBe('COMPRA CARTAO 1234')
    })

    it('fills the merchant key and the matched rule category', () => {
        const row = toTransactionRow(raw(), {
            ...ctx,
            rules: [{ pattern: 'continente', categoryId: 'food' }],
        })

        expect(row).toMatchObject({
            user_id: 'user-1',
            connection_id: 'conn-1',
            merchant_key: 'continente modelo',
            category_id: 'food',
            category_source: CategorySource.Rule,
        })
    })

    it('leaves the category empty when no rule matches', () => {
        const row = toTransactionRow(raw(), ctx)

        expect(row?.category_id).toBeNull()
        expect(row?.category_source).toBeNull()
    })
})

describe('toExternalId', () => {
    it('prefers entry_reference, then transaction_id', () => {
        expect(toExternalId(raw())).toBe('ref-1')
        expect(toExternalId(raw({ entry_reference: undefined, transaction_id: 'tx-9' }))).toBe(
            'tx-9'
        )
    })

    it('falls back to a stable 64 character hash', () => {
        const withoutIds = raw({ entry_reference: undefined })
        const first = toExternalId(withoutIds)

        expect(first).toMatch(/^[0-9a-f]{64}$/u)
        expect(toExternalId(withoutIds)).toBe(first)
    })
})
