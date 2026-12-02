import { describe, expect, it } from 'vitest'
import { createAiAnalysisPrompt } from '@/modules/portfolio-export/ai-prompt.helpers'
import type { BankBalanceSummary } from '@/types/BankConnection'
import { makeHolding } from '@/tests/fixtures/holding'
import { Ticker } from '@/types/core/Ticker'
import { TickerType } from '@/types/core/TickerType'

const NOW = new Date('2026-12-02T12:00:00Z')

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
        expect(prompt).toContain('## Investor profile')
        expect(prompt).toContain('aggressive investor')
    })

    it('groups all ticker types including Cambio and Other', () => {
        const prompt = build({
            holdings: [
                makeHolding({ symbol: Ticker.BTC, tickerType: TickerType.Crypto }),
                makeHolding({ symbol: Ticker.USD_EUR, tickerType: TickerType.Cambio }),
                makeHolding({ symbol: Ticker.MON, tickerType: undefined }),
            ],
        })
        const crypto = prompt.indexOf('### CRYPTO')
        const cambio = prompt.indexOf('### CAMBIO')
        const other = prompt.indexOf('### Other')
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
        expect(btcLine).toContain('Invested')
        expect(btcLine).toContain('Current value')
        expect(ethLine).toContain('25,0%')
    })

    it('handles no holdings', () => {
        const prompt = build({ holdings: [] })
        expect(prompt).toContain('No positions.')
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
        expect(prompt).toContain('## Emergency fund')
        expect(prompt).toContain('Goal:')
        expect(prompt).toContain('Progress: 50,0%')
    })

    it('says when the bank account is not configured', () => {
        const prompt = build({ bankBalance: makeBank({ isConfigured: false }) })
        expect(prompt).toContain('Bank account not configured.')
        expect(prompt).not.toContain('Progress')
    })

    it('says when the balance failed to load', () => {
        const prompt = build({ bankBalance: makeBank({ loadFailed: true }) })
        expect(prompt).toContain('Balance unavailable (failed to load).')
        expect(prompt).not.toContain('Progress')
    })

    it('says when the balance is unknown instead of zero', () => {
        const prompt = build({ bankBalance: makeBank({ balance: null }) })
        expect(prompt).toContain('Balance unknown.')
        expect(prompt).not.toContain('Progress')
    })

    it('says when there is no emergency fund goal', () => {
        const prompt = build({ emergencyFundGoalEur: null })
        expect(prompt).toContain('No goal set.')
        expect(prompt).not.toContain('Progress')
    })

    it('asks for the answer in European Portuguese', () => {
        expect(build()).toContain('Respond in European Portuguese (pt-PT)')
    })

    it('prints the date from now', () => {
        expect(build()).toContain('Date: 2026-12-02')
    })
})
