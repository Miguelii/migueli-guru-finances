import { describe, expect, it } from 'vitest'
import {
    MONEY_CATEGORIES_ROUTE_PATH,
    MONEY_EMERGENCY_FUND_ROUTE_PATH,
    MONEY_MOVEMENTS_ROUTE_PATH,
    MONEY_OVERVIEW_ROUTE_PATH,
    MONEY_ROUTE_PATH,
} from '@/lib/constants'
import { buildTabHref, getActiveMoneyTab } from '@/modules/money/money-tabs/money-tabs.helpers'

describe('getActiveMoneyTab', () => {
    it('returns the href of the tab the pathname belongs to', () => {
        expect(getActiveMoneyTab(MONEY_MOVEMENTS_ROUTE_PATH)).toBe(MONEY_MOVEMENTS_ROUTE_PATH)
        expect(getActiveMoneyTab(MONEY_EMERGENCY_FUND_ROUTE_PATH)).toBe(
            MONEY_EMERGENCY_FUND_ROUTE_PATH
        )
        expect(getActiveMoneyTab(`${MONEY_CATEGORIES_ROUTE_PATH}/anything`)).toBe(
            MONEY_CATEGORIES_ROUTE_PATH
        )
    })

    it('falls back to Overview for the bare money path or an unknown one', () => {
        expect(getActiveMoneyTab(MONEY_ROUTE_PATH)).toBe(MONEY_OVERVIEW_ROUTE_PATH)
        expect(getActiveMoneyTab('/portfolio/money/unknown')).toBe(MONEY_OVERVIEW_ROUTE_PATH)
    })

    it('does not mistake a path that only shares a prefix for a tab', () => {
        expect(getActiveMoneyTab(`${MONEY_MOVEMENTS_ROUTE_PATH}-old`)).toBe(
            MONEY_OVERVIEW_ROUTE_PATH
        )
    })
})

describe('buildTabHref', () => {
    it('keeps only the params that apply to every tab', () => {
        const params = new URLSearchParams(
            'hide_prices=true&money_month=2026-11&money_movement_id=abc&movements_search=x'
        )

        expect(buildTabHref(MONEY_MOVEMENTS_ROUTE_PATH, params)).toBe(
            `${MONEY_MOVEMENTS_ROUTE_PATH}?hide_prices=true&money_month=2026-11`
        )
    })

    it('adds no query string without shared params', () => {
        expect(
            buildTabHref(MONEY_MOVEMENTS_ROUTE_PATH, new URLSearchParams('bank=connected'))
        ).toBe(MONEY_MOVEMENTS_ROUTE_PATH)
    })
})
