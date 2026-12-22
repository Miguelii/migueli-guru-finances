import {
    MONEY_TAB_SHARED_PARAMS,
    MONEY_TABS,
} from '@/modules/money/money-tabs/money-tabs.constants'

/**
 * Href of the tab the pathname belongs to, Overview when none matches.
 *
 * @param pathname - Current URL pathname.
 */
export function getActiveMoneyTab(pathname: string): string {
    const tab = MONEY_TABS.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))

    return tab?.href ?? MONEY_TABS[0].href
}

/**
 * Tab link that carries only the params shared by every tab.
 *
 * @param href - Tab path.
 * @param searchParams - Current search params.
 */
export function buildTabHref(href: string, searchParams: URLSearchParams): string {
    const shared = new URLSearchParams()

    for (const key of MONEY_TAB_SHARED_PARAMS) {
        const value = searchParams.get(key)
        if (value !== null) shared.set(key, value)
    }

    const queryString = shared.toString()

    return queryString === '' ? href : `${href}?${queryString}`
}
