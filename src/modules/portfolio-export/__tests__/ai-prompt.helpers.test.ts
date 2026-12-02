import { describe, expect, it } from 'vitest'
import { createAiAnalysisPrompt } from '@/modules/portfolio-export/ai-prompt.helpers'
import type { BankBalanceSummary } from '@/types/BankConnection'
import type { HoldingSummary } from '@/types/Holding'
import { Currency } from '@/types/core/Currency'
import { Ticker } from '@/types/core/Ticker'
import { TickerType } from '@/types/core/TickerType'

const NOW = new Date('2026-12-02T12:00:00Z')

const makeHolding = (overrides: Partial<HoldingSummary>): HoldingSummary => ({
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

const makeBank = (overrides: Partial<BankBalanceSummary> = {}): BankBalanceSummary => ({
    isConfigured: true,
    loadFailed: false,
    isConnected: true,
    balance: 5000,
    currency: 'EUR',
    balanceUpdatedAt: null,
    consentValidUntil: null,
    lastSyncStatus: null,
    ...overrides,
})

const build = (overrides: Partial<Parameters<typeof createAiAnalysisPrompt>[0]> = {}): string =>
    createAiAnalysisPrompt({
        holdings: [makeHolding({})],
        bankBalance: makeBank(),
        emergencyFundGoalEur: 10000,
        now: NOW,
        ...overrides,
    })

describe('createAiAnalysisPrompt', () => {
    it('includes the aggressive investor profile', () => {
        const prompt = build()
        expect(prompt).toContain('## Perfil do investidor')
        expect(prompt).toContain('investidor agressivo')
    })

    it('groups all ticker types including Cambio and Outros', () => {
        const prompt = build({
            holdings: [
                makeHolding({ symbol: Ticker.BTC, tickerType: TickerType.Crypto }),
                makeHolding({ symbol: Ticker.USD_EUR, tickerType: TickerType.Cambio }),
                makeHolding({ symbol: Ticker.MON, tickerType: undefined }),
            ],
        })
        const crypto = prompt.indexOf('### CRYPTO')
        const cambio = prompt.indexOf('### CAMBIO')
        const other = prompt.indexOf('### Outros')
        expect(crypto).toBeGreaterThan(-1)
        expect(cambio).toBeGreaterThan(crypto)
        expect(other).toBeGreaterThan(cambio)
        expect(prompt).not.toContain('### ETF')
        expect(prompt).toContain(Ticker.MON)
    })

    it('lists invested, current value and weight per holding', () => {
        const prompt = build({
            holdings: [
                makeHolding({ symbol: Ticker.BTC, current_value_eur: 300 }),
                makeHolding({ symbol: Ticker.ETH, current_value_eur: 100 }),
            ],
        })
        const btcLine = prompt.split('\n').find((line) => line.includes(Ticker.BTC))
        const ethLine = prompt.split('\n').find((line) => line.includes(Ticker.ETH))
        expect(btcLine).toContain('75,0%')
        expect(btcLine).toContain('Investido')
        expect(btcLine).toContain('Valor atual')
        expect(ethLine).toContain('25,0%')
    })

    it('handles no holdings', () => {
        const prompt = build({ holdings: [] })
        expect(prompt).toContain('Sem posições.')
        expect(prompt).not.toContain('NaN')
        expect(prompt).not.toContain('Infinity')
    })

    it('shows 0,0% weights when total current value is zero', () => {
        const prompt = build({ holdings: [makeHolding({ current_value_eur: 0 })] })
        expect(prompt).not.toContain('NaN')
        expect(prompt).toContain('0,0%')
    })

    it('shows balance, goal and progress for the emergency fund', () => {
        const prompt = build()
        expect(prompt).toContain('## Fundo de emergência')
        expect(prompt).toContain('Meta:')
        expect(prompt).toContain('Progresso: 50,0%')
    })

    it('says when the bank account is not configured', () => {
        const prompt = build({ bankBalance: makeBank({ isConfigured: false }) })
        expect(prompt).toContain('Conta bancária não configurada.')
        expect(prompt).not.toContain('Progresso')
    })

    it('says when the balance failed to load', () => {
        const prompt = build({ bankBalance: makeBank({ loadFailed: true }) })
        expect(prompt).toContain('Saldo indisponível (erro ao carregar).')
        expect(prompt).not.toContain('Progresso')
    })

    it('says when the balance is unknown instead of zero', () => {
        const prompt = build({ bankBalance: makeBank({ balance: null }) })
        expect(prompt).toContain('Saldo desconhecido.')
        expect(prompt).not.toContain('Progresso')
    })

    it('says when there is no emergency fund goal', () => {
        const prompt = build({ emergencyFundGoalEur: null })
        expect(prompt).toContain('Sem meta definida.')
        expect(prompt).not.toContain('Progresso')
    })

    it('prints the date from now', () => {
        expect(build()).toContain('Data: 02/12/2026')
    })
})
