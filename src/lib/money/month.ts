const LISBON_TIME_ZONE = 'Europe/Lisbon'

/**
 * Month (`YYYY-MM`) of a plain `YYYY-MM-DD` date. A string slice on purpose: building a `Date`
 * would shift the day across timezones.
 *
 * @param date - Booking date as stored (`YYYY-MM-DD`)
 */
export function toMonthKey(date: string): string {
    return date.slice(0, 7)
}

type MonthRange = {
    from: string
    to: string
}

/**
 * First and last day of a month, as `YYYY-MM-DD`.
 *
 * @param month - `YYYY-MM`
 */
export function monthRange(month: string): MonthRange {
    const [year = 0, monthNumber = 1] = month.split('-').map(Number)
    const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()

    return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}` }
}

export function shiftMonth(month: string, delta: number): string {
    const [year = 0, monthNumber = 1] = month.split('-').map(Number)
    const shifted = new Date(Date.UTC(year, monthNumber - 1 + delta, 1))

    return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`
}

export function currentMonthKey(now: Date = new Date()): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: LISBON_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
    }).formatToParts(now)

    const year = parts.find(({ type }) => type === 'year')?.value
    const month = parts.find(({ type }) => type === 'month')?.value

    return `${year}-${month}`
}

/**
 * The `count` months ending at `month`, oldest first.
 *
 * @param month - Last month, `YYYY-MM`
 * @param count - How many months to list
 */
export function getTrendMonths(month: string, count: number): string[] {
    return Array.from({ length: count }, (_, index) => shiftMonth(month, index - (count - 1)))
}

/**
 * Months offered by a month picker, newest first. The selected and the current month are always
 * included, so the picker never shows a value it cannot select.
 *
 * @param months - Months that have movements (`YYYY-MM`)
 * @param selected - Month in use
 * @param current - Current month
 */
export function buildMonthOptions(months: string[], selected: string, current: string): string[] {
    return [...new Set([...months, selected, current])].toSorted((a, b) => b.localeCompare(a))
}
