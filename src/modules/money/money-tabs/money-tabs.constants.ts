import {
    MONEY_CATEGORIES_ROUTE_PATH,
    MONEY_EMERGENCY_FUND_ROUTE_PATH,
    MONEY_EXPENSES_ROUTE_PATH,
    MONEY_MOVEMENTS_ROUTE_PATH,
    MONEY_OVERVIEW_ROUTE_PATH,
} from '@/lib/constants'

export const MONEY_TABS = [
    { title: 'Overview', href: MONEY_OVERVIEW_ROUTE_PATH },
    { title: 'Movements', href: MONEY_MOVEMENTS_ROUTE_PATH },
    { title: 'Expenses', href: MONEY_EXPENSES_ROUTE_PATH },
    { title: 'Emergency Fund', href: MONEY_EMERGENCY_FUND_ROUTE_PATH },
    { title: 'Categories', href: MONEY_CATEGORIES_ROUTE_PATH },
] as const

// Params kept when moving between tabs (the rest are filters of a single tab)
export const MONEY_TAB_SHARED_PARAMS = ['hide_prices', 'money_month'] as const
