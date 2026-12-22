import { describe, expect, it } from 'vitest'
import { getNavCounts, isNavItemActive } from '@/components/app-sidebar/app-sidebar.helpers'
import { makeHolding } from '@/tests/fixtures/holding'
import { Ticker } from '@/types/core/Ticker'

const holdings = [
    makeHolding({ ticker_id: Ticker.ETH, symbol: Ticker.ETH, current_value_eur: 200 }),
    makeHolding({ ticker_id: Ticker.BTC, symbol: Ticker.BTC, current_value_eur: 600 }),
    makeHolding({ ticker_id: Ticker.VUAA, symbol: Ticker.VUAA, current_value_eur: 200 }),
    makeHolding({
        ticker_id: Ticker.SOL,
        symbol: Ticker.SOL,
        total_quantity: 0,
        current_value_eur: 0,
    }),
]

describe('getNavCounts', () => {
    it('counts transactions, open positions and watchlist assets', () => {
        const transactions = [{}, {}, {}]
        const data = [{}, {}]

        expect(getNavCounts(transactions, data, holdings)).toEqual({
            positions: 3,
            transactions: 3,
            watchlist: 2,
        })
    })
})

describe('isNavItemActive', () => {
    it('matches the exact url', () => {
        expect(isNavItemActive({ url: '/portfolio/positions' }, '/portfolio/positions')).toBe(true)
    })

    it('matches a page nested under the item', () => {
        expect(isNavItemActive({ url: '/portfolio/planning' }, '/portfolio/planning/house')).toBe(
            true
        )
    })

    it('matches any of the extra paths of an item (the Money tabs)', () => {
        const money = { url: '/portfolio/overview', alsoActiveOn: ['/portfolio/movements'] }

        expect(isNavItemActive(money, '/portfolio/movements')).toBe(true)
        expect(isNavItemActive(money, '/portfolio/news')).toBe(false)
    })

    it('never keeps the dashboard active on other pages', () => {
        expect(isNavItemActive({ url: '/portfolio' }, '/portfolio/overview')).toBe(false)
    })

    it('does not match a path that only shares a prefix', () => {
        expect(isNavItemActive({ url: '/portfolio/news' }, '/portfolio/news-archive')).toBe(false)
    })
})
