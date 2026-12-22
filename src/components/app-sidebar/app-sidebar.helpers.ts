import type { NavCounts } from '@/components/app-sidebar/app-sidebar.constants'
import { PRIVATE_ROUTE_PATH } from '@/lib/constants'
import type { HoldingSummary } from '@/types/Holding'

export function buildNavHref(url: string, queryString: string) {
    return queryString.length > 0 ? `${url}?${queryString}` : url
}

/**
 * Whether the sidebar item is the current page. Nested pages (the Money tabs) keep their item
 * active; the dashboard only matches itself because every page lives under its path.
 *
 * @param url - Url of the sidebar item.
 * @param pathname - Current URL pathname.
 */
export function isNavItemActive(url: string, pathname: string) {
    if (pathname === url) return true

    return url !== PRIVATE_ROUTE_PATH && pathname.startsWith(`${url}/`)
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
