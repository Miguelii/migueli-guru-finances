import type { HoldingSummary } from '@/types/Holding'
import { Currency } from '@/types/core/Currency'
import { Ticker } from '@/types/core/Ticker'
import { TickerType } from '@/types/core/TickerType'

/**
 * Builds a `HoldingSummary` for tests: 1 ETH bought for 100 € and worth 120 €,
 * with any field overridden.
 */
export const makeHolding = (overrides: Partial<HoldingSummary> = {}): HoldingSummary => ({
    ticker_id: Ticker.ETH,
    symbol: Ticker.ETH,
    tickerLogo: undefined,
    tickerHexColor: undefined,
    tickerType: TickerType.Crypto,
    currency: Currency.EUR,
    total_quantity: 1,
    total_invested: 100,
    total_fees: 0,
    current_price: 120,
    current_value: 120,
    avg_cost_per_share: 100,
    realized_gl: 0,
    unrealized_gl: 20,
    unrealized_gl_pct: 20,
    unrealized_gl_with_fees: 20,
    unrealized_gl_with_fees_pct: 20,
    total_gl: 20,
    total_gl_pct: 20,
    total_gl_with_fees: 20,
    total_gl_with_fees_pct: 20,
    current_price_eur: 120,
    current_value_eur: 120,
    total_invested_eur: 100,
    total_fees_eur: 0,
    realized_gl_eur: 0,
    unrealized_gl_eur: 20,
    unrealized_gl_eur_pct: 20,
    unrealized_gl_with_fees_eur: 20,
    unrealized_gl_with_fees_eur_pct: 20,
    total_gl_eur: 20,
    ...overrides,
})
