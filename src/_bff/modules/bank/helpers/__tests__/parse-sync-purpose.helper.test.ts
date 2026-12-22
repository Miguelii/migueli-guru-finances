import { describe, expect, it } from 'vitest'
import { parseSyncPurpose } from '@/_bff/modules/bank/helpers/parse-sync-purpose.helper'
import { BankPurpose } from '@/types/BankConnection'

describe('parseSyncPurpose', () => {
    it('reads the checking purpose from the request body', () => {
        expect(parseSyncPurpose({ purpose: 'CHECKING' })).toBe(BankPurpose.Checking)
    })

    it('defaults to the emergency fund for the existing cron body', () => {
        expect(parseSyncPurpose({})).toBe(BankPurpose.EmergencyFund)
    })

    it('defaults to the emergency fund for a missing or invalid body', () => {
        expect(parseSyncPurpose(null)).toBe(BankPurpose.EmergencyFund)
        expect(parseSyncPurpose({ purpose: 'SAVINGS' })).toBe(BankPurpose.EmergencyFund)
    })
})
