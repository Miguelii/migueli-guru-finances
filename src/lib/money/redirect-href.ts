type SearchParams = Record<string, string | string[] | undefined>

/**
 * Destination of a redirect that keeps the query string of the old URL (hide_prices, the
 * bank connection result, ...).
 *
 * @param path - New pathname.
 * @param searchParams - Search params of the old URL.
 */
export function toRedirectHref(path: string, searchParams: SearchParams): string {
    const query = new URLSearchParams()

    for (const [key, value] of Object.entries(searchParams)) {
        if (value === undefined) continue

        for (const item of Array.isArray(value) ? value : [value]) query.append(key, item)
    }

    const queryString = query.toString()

    return queryString === '' ? path : `${path}?${queryString}`
}
