import { describe, expect, it } from 'vitest'
import { pickAccount } from '@/_bff/modules/bank/helpers/pick-account.helper'

describe('pickAccount', () => {
    it('prefers the current account over the first one', () => {
        const accounts = [
            { uid: 'savings', cash_account_type: 'SVGS' },
            { uid: 'current', cash_account_type: 'CACC' },
        ]

        expect(pickAccount(accounts)?.uid).toBe('current')
    })

    it('falls back to the first account without a current account', () => {
        const accounts = [{ uid: 'first' }, { uid: 'second', cash_account_type: 'SVGS' }]

        expect(pickAccount(accounts)?.uid).toBe('first')
    })

    it('returns null without accounts', () => {
        expect(pickAccount([])).toBeNull()
    })
})
