import {
    TRANSACTIONS_HISTORY_DAYS,
    TRANSACTIONS_SYNC_OVERLAP_DAYS,
} from '@/_bff/modules/bank/bank.constants'

const DAY_MS = 24 * 60 * 60 * 1000

function subtractDays(date: string, days: number): string {
    return new Date(new Date(`${date}T00:00:00Z`).getTime() - days * DAY_MS)
        .toISOString()
        .slice(0, 10)
}

/**
 * First day to ask the bank for: a few days before the latest stored movement (late bookings),
 * or the full history window when nothing is stored yet.
 *
 * @param latestBookingDate - `YYYY-MM-DD` of the newest stored movement, or null
 * @param today - `YYYY-MM-DD`
 */
export function getTransactionsDateFrom(latestBookingDate: string | null, today: string): string {
    return latestBookingDate
        ? subtractDays(latestBookingDate, TRANSACTIONS_SYNC_OVERLAP_DAYS)
        : subtractDays(today, TRANSACTIONS_HISTORY_DAYS)
}
