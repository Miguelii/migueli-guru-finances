import { describe, expect, it } from 'vitest'
import { createPortfolioOverview } from '@/modules/portfolio-export/portfolio-export.helpers'
import { makeHolding } from '@/tests/fixtures/holding'
import { Ticker } from '@/types/core/Ticker'
import { TickerType } from '@/types/core/TickerType'

describe('createPortfolioOverview', () => {
    it('groups holdings and uses the chart allocation bases', () => {
        const overview = createPortfolioOverview([
            makeHolding({ symbol: Ticker.ETH, current_value_eur: 600, total_invested_eur: 400 }),
            makeHolding({
                symbol: Ticker.SOL,
                ticker_id: Ticker.SOL,
                current_value_eur: 300,
                total_invested_eur: 100,
            }),
            makeHolding({
                symbol: Ticker.ATCH,
                ticker_id: Ticker.ATCH,
                tickerType: TickerType.Stock,
                current_value_eur: 100,
                total_invested_eur: 500,
            }),
            makeHolding({ tickerType: TickerType.Cambio, symbol: Ticker.USD_EUR }),
        ])

        expect(overview).toBe(
            'CRYPTO - 90,0%\n' +
                'ETH  | Quantity 1 | AC/Share 100,00 € | Allocation 40,0% | Invested 400,00 €\n' +
                'SOL  | Quantity 1 | AC/Share 100,00 € | Allocation 10,0% | Invested 100,00 €\n\n' +
                'STOCK - 10,0%\n' +
                'ATCH | Quantity 1 | AC/Share 100,00 € | Allocation 50,0% | Invested 500,00 €\n\n' +
                'Total Invested: 1000,00 €'
        )
    })

    it('returns an empty string when there are no supported holdings', () => {
        expect(createPortfolioOverview([])).toBe('')
        expect(createPortfolioOverview([makeHolding({ tickerType: TickerType.Cambio })])).toBe('')
    })

    it('does not produce invalid percentages for zero totals', () => {
        const overview = createPortfolioOverview([
            makeHolding({ current_value_eur: 0, total_invested_eur: 0 }),
        ])

        expect(overview).toContain('CRYPTO - 0,0%')
        expect(overview).toContain('Allocation 0,0%')
        expect(overview).toContain('Total Invested: 0,00 €')
    })
})
