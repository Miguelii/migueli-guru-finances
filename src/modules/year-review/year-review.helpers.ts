import { getDeltaTone, type DeltaTone } from '@/components/ui/delta-badge.helpers'
import { MONTH_LABELS } from '@/lib/constants/transactions'
import { formatCurrency, formatPercentage } from '@/lib/portfolio/formaters'
import { Currency } from '@/types/core/Currency'
import type { YearReview } from '@/types/YearReview'

// Amounts and percentages are shown with two decimals: smaller leftovers of the calculations count as zero
// (`+ 0` turns a negative zero into zero)
function roundToTwoDecimals(value: number): number {
    return Math.round(value * 100) / 100 + 0
}

export function getAmountTone(value: number): DeltaTone {
    return getDeltaTone(roundToTwoDecimals(value))
}

/**
 * Formats an EUR amount with an explicit plus sign on gains (e.g. `+12,50 €`).
 *
 * @param value - Amount in EUR.
 */
export function formatSignedEur(value: number): string {
    const amount = roundToTwoDecimals(value)
    return `${amount > 0 ? '+' : ''}${formatCurrency(amount, Currency.EUR)}`
}

/**
 * Formats a percentage with an explicit plus sign on gains (e.g. `+16.70%`).
 *
 * @param value - Percentage, e.g. `16.7` for 16.7%.
 */
export function formatSignedPercentage(value: number): string {
    const percentage = roundToTwoDecimals(value)
    return `${percentage > 0 ? '+' : ''}${formatPercentage(percentage)}`
}

/**
 * Picks the year to show: the requested one, else the newest with transactions, else the newest.
 *
 * @param reviews - One review per year, newest first (never empty).
 * @param requestedYear - Year in the URL, which may not exist.
 */
export function resolveReview(reviews: YearReview[], requestedYear: number | null): YearReview {
    return (
        reviews.find((review) => review.year === requestedYear) ??
        reviews.find((review) => review.transactionsCount > 0) ??
        reviews[0]!
    )
}

export function getYearLabel({ year, isCurrent }: YearReview): string {
    return isCurrent ? `${year} so far` : String(year)
}

export function getInvestedHint(review: YearReview): string {
    const { year, buysCount, isCurrent, investedChangePct } = review
    const buys = `${buysCount} ${buysCount === 1 ? 'buy' : 'buys'}`

    if (isCurrent) return `${buys} so far`
    if (investedChangePct === null) return buys

    const change = Math.round(Math.abs(investedChangePct))
    if (change === 0) return `${buys}, same as ${year - 1}`

    return `${buys}, ${change}% ${investedChangePct > 0 ? 'more' : 'less'} than ${year - 1}`
}

/**
 * Rewards and fees of the year, and whether its result uses estimated prices.
 *
 * @param review - The year.
 * @param isLoadingPrices - While the prices are on their way nothing is called estimated.
 */
export function getResultHint(
    { rewardsCount, feesEur, isEstimated }: YearReview,
    isLoadingPrices: boolean
): string {
    const rewards = `${rewardsCount} staking ${rewardsCount === 1 ? 'reward' : 'rewards'}`
    const estimated = isEstimated && !isLoadingPrices ? ' (includes estimated prices)' : ''

    return `${rewards}, ${formatCurrency(feesEur, Currency.EUR)} in fees${estimated}`
}

export function getSalesHint(count: number, kind: 'gain' | 'loss'): string {
    if (count === 0) return `No sales with a ${kind}`
    return `${count} ${count === 1 ? 'sale' : 'sales'} with a ${kind}`
}

export function getMonthsSummary({ year, purchases, monthlyAverageEur }: YearReview): string {
    const { bestMonth } = purchases
    if (!bestMonth) return `No purchases in ${year}`

    const best = `${MONTH_LABELS[bestMonth.month]}, ${formatCurrency(bestMonth.totalEur, Currency.EUR)}`
    return `Best month: ${best}. Average: ${formatCurrency(monthlyAverageEur, Currency.EUR)}.`
}

export function getAllYearsTotals(reviews: YearReview[]) {
    return {
        investedEur: reviews.reduce((total, review) => total + review.investedEur, 0),
        resultEur: reviews.reduce((total, review) => total + review.resultEur, 0),
    }
}
