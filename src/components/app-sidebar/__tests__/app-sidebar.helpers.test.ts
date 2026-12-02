import { describe, expect, it } from 'vitest'
import { getNavCounts } from '@/components/app-sidebar/app-sidebar.helpers'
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
