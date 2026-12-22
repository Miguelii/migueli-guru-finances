import { describe, expect, it } from 'vitest'
import { toMovement } from '@/_bff/modules/money/helpers/to-movement.helper'
import { CategorySource } from '@/types/Money'

describe('toMovement', () => {
    it('renames the columns and converts a numeric string amount', () => {
        expect(
            toMovement({
                id: 'm1',
                booking_date: '2026-12-01',
                amount: '-12.50',
                currency: 'EUR',
                counterparty: 'Shop',
                description: null,
                merchant_key: 'shop',
                category_id: 'food',
                category_source: CategorySource.Manual,
            })
        ).toEqual({
            id: 'm1',
            bookingDate: '2026-12-01',
            amount: -12.5,
            currency: 'EUR',
            counterparty: 'Shop',
            description: null,
            merchantKey: 'shop',
            categoryId: 'food',
            categorySource: CategorySource.Manual,
        })
    })
})
