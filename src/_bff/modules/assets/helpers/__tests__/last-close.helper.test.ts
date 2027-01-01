import { describe, expect, it } from 'vitest'
import { getLastClose } from '@/_bff/modules/assets/helpers/last-close.helper'

describe('getLastClose', () => {
    it('returns the latest close on or before the day', () => {
        const closes = new Map([
            ['2026-12-30', 10],
            ['2026-12-29', 9],
            ['2027-01-01', 99],
        ])

        expect(getLastClose(closes, '2026-12-31')).toBe(10)
    })

    it('uses the close of the day itself', () => {
        expect(getLastClose(new Map([['2026-12-31', 11]]), '2026-12-31')).toBe(11)
    })

    it('returns null without a close', () => {
        expect(getLastClose(new Map(), '2026-12-31')).toBeNull()
    })
})
