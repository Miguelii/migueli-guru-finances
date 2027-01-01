import type * as React from 'react'

import {
    BanknoteIcon,
    BriefcaseBusinessIcon,
    CalendarRangeIcon,
    CircleDollarSignIcon,
    DatabaseZapIcon,
    LayoutDashboardIcon,
    NewspaperIcon,
    ReceiptTextIcon,
    ScrollTextIcon,
    SettingsIcon,
    TrendingUpIcon,
    WalletIcon,
    type LucideProps,
} from 'lucide-react'
import {
    CACHE_ROUTE_PATH,
    MONEY_CATEGORIES_ROUTE_PATH,
    MONEY_EMERGENCY_FUND_ROUTE_PATH,
    MONEY_EXPENSES_ROUTE_PATH,
    MONEY_MOVEMENTS_ROUTE_PATH,
    MONEY_OVERVIEW_ROUTE_PATH,
    NEWS_ROUTE_PATH,
    PAYSLIPS_ROUTE_PATH,
    PLANNING_ROUTE_PATH,
    LOGS_ROUTE_PATH,
    POSITIONS_ROUTE_PATH,
    PRICES_ROUTE_PATH,
    PRIVATE_ROUTE_PATH,
    SETTINGS_ROUTE_PATH,
    TRANSACTIONS_ROUTE_PATH,
    YEAR_REVIEW_ROUTE_PATH,
} from '@/lib/constants'

type NavIcon = React.ForwardRefExoticComponent<
    Omit<LucideProps, 'ref'> & React.RefAttributes<SVGSVGElement>
>

type NavCountKey = 'positions' | 'transactions' | 'watchlist'

export type NavCounts = Record<NavCountKey, number>

type NavItem = {
    title: string
    url: string
    // Other pages that keep this item active (the tabs of a page spread over several routes)
    alsoActiveOn?: readonly string[]
    Icon: NavIcon
    countKey?: NavCountKey
}

export type NavGroup = {
    label?: string
    items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
    {
        label: 'Overview',
        items: [
            {
                title: 'Portfolio',
                url: PRIVATE_ROUTE_PATH,
                Icon: LayoutDashboardIcon,
            },
            {
                title: 'Positions',
                url: POSITIONS_ROUTE_PATH,
                Icon: BriefcaseBusinessIcon,
                countKey: 'positions',
            },
            {
                title: 'Transactions',
                url: TRANSACTIONS_ROUTE_PATH,
                Icon: ReceiptTextIcon,
                countKey: 'transactions',
            },
            {
                title: 'SpotifyIshWrapp',
                url: YEAR_REVIEW_ROUTE_PATH,
                Icon: CalendarRangeIcon,
            },
            {
                title: 'Watchlist',
                url: PRICES_ROUTE_PATH,
                Icon: CircleDollarSignIcon,
                countKey: 'watchlist',
            },
            {
                title: 'News',
                url: NEWS_ROUTE_PATH,
                Icon: NewspaperIcon,
            },
        ],
    },
    {
        label: 'Planning',
        items: [
            {
                title: 'Planning',
                url: PLANNING_ROUTE_PATH,
                Icon: TrendingUpIcon,
            },
            {
                title: 'Payslips',
                url: PAYSLIPS_ROUTE_PATH,
                Icon: BanknoteIcon,
            },
            {
                title: 'Money',
                url: MONEY_OVERVIEW_ROUTE_PATH,
                alsoActiveOn: [
                    MONEY_MOVEMENTS_ROUTE_PATH,
                    MONEY_EXPENSES_ROUTE_PATH,
                    MONEY_EMERGENCY_FUND_ROUTE_PATH,
                    MONEY_CATEGORIES_ROUTE_PATH,
                ],
                Icon: WalletIcon,
            },
        ],
    },
    {
        label: 'System',
        items: [
            {
                title: 'Settings',
                url: SETTINGS_ROUTE_PATH,
                Icon: SettingsIcon,
            },
            {
                title: 'Logs',
                url: LOGS_ROUTE_PATH,
                Icon: ScrollTextIcon,
            },
        ],
    },
]

// Only added to the sidebar in development (the page 404s elsewhere)
export const DEV_NAV_GROUP: NavGroup = {
    label: 'Dev tools',
    items: [
        {
            title: 'Cache',
            url: CACHE_ROUTE_PATH,
            Icon: DatabaseZapIcon,
        },
    ],
}
