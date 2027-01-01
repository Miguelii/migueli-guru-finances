/**
 * Latest close on or before a day, or `null` when there is none.
 *
 * @param closes - Daily closes keyed by `YYYY-MM-DD` (any order).
 * @param to - Last day to consider, `YYYY-MM-DD`.
 */
export function getLastClose(closes: Map<string, number>, to: string): number | null {
    let lastDay = ''

    for (const day of closes.keys()) {
        if (day <= to && day > lastDay) lastDay = day
    }

    return closes.get(lastDay) ?? null
}
