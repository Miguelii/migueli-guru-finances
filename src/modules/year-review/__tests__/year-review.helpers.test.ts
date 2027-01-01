import { describe, expect, it } from 'vitest'
import { formatCurrency } from '@/lib/portfolio/formaters'
import {
    formatSignedEur,
    formatSignedPercentage,
    getAllYearsTotals,
    getAmountTone,
    getInvestedHint,
    getMonthsSummary,
    getResultHint,
    getSalesHint,
    resolveReview,
} from '@/modules/year-review/year-review.helpers'
import { Currency } from '@/types/core/Currency'
import type { YearReview } from '@/types/YearReview'

const makeReview = (overrides: Partial<YearReview> = {}): YearReview => ({
    year: 2026,
    isCurrent: false,
    transactionsCount: 1,
    buysCount: 0,
    rewardsCount: 0,
    feesEur: 0,
    investedEur: 0,
    investedChangePct: null,
    monthlyAverageEur: 0,
    resultEur: 0,
    resultPct: null,
    realizedEur: 0,
    unrealizedChangeEur: 0,
    gainsEur: 0,
    gainsCount: 0,
    lossesEur: 0,
    lossesCount: 0,
    isEstimated: false,
    products: [],
    sales: [],
    purchases: { months: [], assets: [], totalEur: 0, avgEur: 0, bestMonth: null },
    ...overrides,
})

const eur = (value: number) => formatCurrency(value, Currency.EUR)

describe('resolveReview', () => {
    const reviews = [
        makeReview({ year: 2027, isCurrent: true, transactionsCount: 0 }),
        makeReview({ year: 2026 }),
        makeReview({ year: 2025 }),
    ]

    it('returns the requested year', () => {
        expect(resolveReview(reviews, 2025).year).toBe(2025)
        expect(resolveReview(reviews, 2027).year).toBe(2027)
    })

    it.each([null, 2019, 2040])('opens the newest year with transactions for %s', (year) => {
        expect(resolveReview(reviews, year).year).toBe(2026)
    })

    it('opens the newest year without any transaction', () => {
        const empty = reviews.map((review) => ({ ...review, transactionsCount: 0 }))

        expect(resolveReview(empty, null).year).toBe(2027)
    })
})

describe('getInvestedHint', () => {
    it.each([
        [43.4, '47 buys, 43% more than 2025'],
        [-12.3, '47 buys, 12% less than 2025'],
        [0.2, '47 buys, same as 2025'],
        [-0.4, '47 buys, same as 2025'],
    ])('compares with the previous year (%s)', (investedChangePct, expected) => {
        expect(getInvestedHint(makeReview({ buysCount: 47, investedChangePct }))).toBe(expected)
    })

    it('shows only the buys when there is nothing to compare', () => {
        expect(getInvestedHint(makeReview({ buysCount: 1 }))).toBe('1 buy')
    })

    it('marks the current year as partial', () => {
        expect(getInvestedHint(makeReview({ buysCount: 3, isCurrent: true }))).toBe('3 buys so far')
    })
})

describe('getResultHint', () => {
    it('shows the rewards and the fees', () => {
        expect(getResultHint(makeReview({ rewardsCount: 24, feesEur: 38 }), false)).toBe(
            `24 staking rewards, ${eur(38)} in fees`
        )
        expect(getResultHint(makeReview({ rewardsCount: 1 }), false)).toBe(
            `1 staking reward, ${eur(0)} in fees`
        )
    })

    it('says when prices are estimated', () => {
        expect(getResultHint(makeReview({ isEstimated: true }), false)).toBe(
            `0 staking rewards, ${eur(0)} in fees (includes estimated prices)`
        )
    })
})

describe('getResultHint while the prices load', () => {
    it('does not call the result estimated', () => {
        expect(getResultHint(makeReview({ isEstimated: true }), true)).toBe(
            `0 staking rewards, ${eur(0)} in fees`
        )
    })
})

describe('getSalesHint', () => {
    it('counts the sales', () => {
        expect(getSalesHint(2, 'gain')).toBe('2 sales with a gain')
        expect(getSalesHint(1, 'loss')).toBe('1 sale with a loss')
        expect(getSalesHint(0, 'loss')).toBe('No sales with a loss')
    })
})

describe('formatSignedEur', () => {
    it('adds a plus sign to gains only', () => {
        expect(formatSignedEur(12.5)).toBe(`+${eur(12.5)}`)
        expect(formatSignedEur(-12.5)).toBe(eur(-12.5))
        expect(formatSignedEur(0)).toBe(eur(0))
    })

    it('shows a rounding leftover as zero', () => {
        expect(formatSignedEur(1e-10)).toBe(eur(0))
        expect(formatSignedEur(-1e-10)).toBe(eur(0))
    })
})

describe('formatSignedPercentage', () => {
    it('adds a plus sign to gains only', () => {
        expect(formatSignedPercentage(16.7)).toBe('+16.70%')
        expect(formatSignedPercentage(-3.456)).toBe('-3.46%')
        expect(formatSignedPercentage(-0.001)).toBe('0.00%')
    })
})

describe('getAmountTone', () => {
    it('follows the sign of the amount shown', () => {
        expect(getAmountTone(0.01)).toBe('positive')
        expect(getAmountTone(-0.01)).toBe('negative')
        expect(getAmountTone(-1e-10)).toBe('neutral')
    })
})

describe('getMonthsSummary', () => {
    it('shows the best month and the average', () => {
        const review = makeReview({
            monthlyAverageEur: 701.67,
            purchases: {
                months: [],
                assets: [],
                totalEur: 8420,
                avgEur: 701.67,
                bestMonth: { month: 2, totalEur: 1450 },
            },
        })

        expect(getMonthsSummary(review)).toBe(
            `Best month: Mar, ${eur(1450)}. Average: ${eur(701.67)}.`
        )
    })

    it('says when nothing was bought', () => {
        expect(getMonthsSummary(makeReview({ year: 2025 }))).toBe('No purchases in 2025')
    })
})

describe('getAllYearsTotals', () => {
    it('adds up every year', () => {
        const reviews = [
            makeReview({ investedEur: 8420, resultEur: 1930 }),
            makeReview({ investedEur: 5900, resultEur: -110 }),
        ]

        expect(getAllYearsTotals(reviews)).toEqual({ investedEur: 14320, resultEur: 1820 })
    })
})
