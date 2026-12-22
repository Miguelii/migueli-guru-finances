import type { NavCounts } from '@/components/app-sidebar/app-sidebar.constants'
import { PRIVATE_ROUTE_PATH } from '@/lib/constants'
import type { HoldingSummary } from '@/types/Holding'

export function buildNavHref(url: string, queryString: string) {
    return queryString.length > 0 ? `${url}?${queryString}` : url
}

/**
 * Whether the sidebar item is the current page: its url, a page nested under it, or one of
 * its extra paths (the Money tabs). The dashboard only matches itself because every page
 * lives under its path.
 *
 * @param item - Url of the sidebar item and the other paths that keep it active.
 * @param pathname - Current URL pathname.
 */
export function isNavItemActive(
    item: { url: string; alsoActiveOn?: readonly string[] },
    pathname: string
) {
    return [item.url, ...(item.alsoActiveOn ?? [])].some(
        (url) => pathname === url || (url !== PRIVATE_ROUTE_PATH && pathname.startsWith(`${url}/`))
    )
}

export function getNavCounts(
    transactions: readonly unknown[],
    data: readonly unknown[],
    holdings: HoldingSummary[]
): NavCounts {
    return {
        positions: holdings.filter((h) => h.total_quantity > 0).length,
        transactions: transactions.length,
        watchlist: data.length,
    }
}
