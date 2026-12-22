import { describe, expect, it } from 'vitest'
import {
    buildMonthOptions,
    currentMonthKey,
    getTrendMonths,
    monthRange,
    shiftMonth,
    toMonthKey,
} from '@/lib/money/month'

describe('month helpers', () => {
    it('takes the month from a plain date without timezone shifts', () => {
        expect(toMonthKey('2026-12-01')).toBe('2026-12')
        expect(toMonthKey('2026-11-30')).toBe('2026-11')
    })

    it('returns the first and last day of a month', () => {
        expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
        expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
        expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    })

    it('shifts a month across years', () => {
        expect(shiftMonth('2026-01', -1)).toBe('2025-12')
        expect(shiftMonth('2026-12', 1)).toBe('2027-01')
        expect(shiftMonth('2026-12', -5)).toBe('2026-07')
    })

    it('lists the months of a trend ending at the given month, oldest first', () => {
        expect(getTrendMonths('2026-12', 6)).toEqual([
            '2026-07',
            '2026-08',
            '2026-09',
            '2026-10',
            '2026-11',
            '2026-12',
        ])
        expect(getTrendMonths('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
    })

    it('reads the current month in the Lisbon timezone', () => {
        expect(currentMonthKey(new Date('2026-12-31T23:30:00Z'))).toBe('2026-12')
        // Summer time: 23:30 UTC on June 30 is already July 1 in Lisbon
        expect(currentMonthKey(new Date('2026-06-30T23:30:00Z'))).toBe('2026-07')
    })
})

describe('buildMonthOptions', () => {
    it('lists the months newest first and always includes the selected and current month', () => {
        expect(buildMonthOptions(['2026-10', '2026-11'], '2026-09', '2026-12')).toEqual([
            '2026-12',
            '2026-11',
            '2026-10',
            '2026-09',
        ])
    })

    it('does not repeat a month', () => {
        expect(buildMonthOptions(['2026-12', '2026-11'], '2026-12', '2026-12')).toEqual([
            '2026-12',
            '2026-11',
        ])
    })
})
