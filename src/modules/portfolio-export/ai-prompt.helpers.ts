import { formatCurrency, formatQuantity } from '@/lib/portfolio/formaters'
import { toDisplayCurrency } from '@/modules/emergency-fund/emergency-fund-card.helpers'
import {
    AI_PROMPT_INSTRUCTIONS,
    AI_PROMPT_OTHER_LABEL,
    AI_PROMPT_PROFILE,
    AI_PROMPT_TYPE_ORDER,
} from '@/modules/portfolio-export/ai-prompt.constants'
import { formatExportPercentage } from '@/modules/portfolio-export/portfolio-export.helpers'
import type { BankBalanceSummary } from '@/types/BankConnection'
import type { HoldingSummary } from '@/types/Holding'
import type { UserSettings } from '@/types/UserSettings'
import { Currency } from '@/types/core/Currency'

export type AiPromptInput = {
    holdings: HoldingSummary[]
    bankBalance: BankBalanceSummary
    emergencyFundGoalEur: UserSettings['emergencyFundGoalEur']
    now?: Date
}

// sv-SE formats as YYYY-MM-DD, which is unambiguous for any reader
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' })

function eur(value: number): string {
    return formatCurrency(value, Currency.EUR)
}

function share(value: number, total: number): string {
    return formatExportPercentage(total > 0 ? (value / total) * 100 : 0)
}

function formatHoldingLine(holding: HoldingSummary, totalValue: number): string {
    return [
        `- ${holding.symbol}`,
        `Quantity ${formatQuantity(holding.total_quantity, 10)}`,
        `Avg cost ${formatCurrency(holding.avg_cost_per_share, holding.currency, 5)}`,
        `Invested ${eur(holding.total_invested_eur)}`,
        `Current value ${eur(holding.current_value_eur)}`,
        `Unrealised G/L ${eur(holding.unrealized_gl_eur)} (${formatExportPercentage(holding.unrealized_gl_eur_pct)})`,
        `Realised G/L ${eur(holding.realized_gl_eur)}`,
        `Weight ${share(holding.current_value_eur, totalValue)}`,
    ].join(' | ')
}

function buildPositionsSection(holdings: HoldingSummary[], totalValue: number): string {
    if (holdings.length === 0) return '## Positions\nNo positions.'

    const groups: { label: string; items: HoldingSummary[] }[] = [
        ...AI_PROMPT_TYPE_ORDER.map((type) => ({
            label: type,
            items: holdings.filter((holding) => holding.tickerType === type),
        })),
        {
            label: AI_PROMPT_OTHER_LABEL,
            items: holdings.filter(
                (holding) => !AI_PROMPT_TYPE_ORDER.some((type) => type === holding.tickerType)
            ),
        },
    ]

    const sections = groups.flatMap((group) => {
        if (group.items.length === 0) return []

        const groupValue = group.items.reduce((sum, h) => sum + h.current_value_eur, 0)
        return [
            [
                `### ${group.label} (${share(groupValue, totalValue)} of portfolio)`,
                ...group.items.map((holding) => formatHoldingLine(holding, totalValue)),
            ].join('\n'),
        ]
    })

    return ['## Positions', ...sections].join('\n\n')
}

function buildEmergencyFundSection(
    bankBalance: BankBalanceSummary,
    goal: UserSettings['emergencyFundGoalEur']
): string {
    const lines = ['## Emergency fund']
    const balance = bankBalance.isConfigured && !bankBalance.loadFailed ? bankBalance.balance : null

    if (!bankBalance.isConfigured) lines.push('Bank account not configured.')
    else if (bankBalance.loadFailed) lines.push('Balance unavailable (failed to load).')
    else if (balance === null) lines.push('Balance unknown.')
    else lines.push(`Balance: ${formatCurrency(balance, toDisplayCurrency(bankBalance.currency))}`)

    if (goal === null) {
        lines.push('No goal set.')
    } else {
        lines.push(`Goal: ${eur(goal)}`)
        if (balance !== null) lines.push(`Progress: ${share(balance, goal)}`)
    }

    return lines.join('\n')
}

/**
 * Builds a self-contained English prompt (answer requested in pt-PT) asking any AI for a full analysis of the
 * portfolio: instructions, aggressive investor profile, every position, totals and the
 * emergency fund. Always uses real values (ignores `hide_prices`).
 */
export function createAiAnalysisPrompt({
    holdings,
    bankBalance,
    emergencyFundGoalEur,
    now = new Date(),
}: AiPromptInput): string {
    const totalValue = holdings.reduce((sum, h) => sum + h.current_value_eur, 0)
    const totalInvested = holdings.reduce((sum, h) => sum + h.total_invested_eur, 0)
    const totalGl = holdings.reduce((sum, h) => sum + h.total_gl_eur, 0)

    return [
        AI_PROMPT_INSTRUCTIONS,
        AI_PROMPT_PROFILE,
        [
            '## Context',
            `Date: ${dateFormatter.format(now)}`,
            'Base currency: EUR (all € values converted at current rates)',
            'Number format: pt-PT (decimal comma, e.g. 1234,56 € and 12,5%)',
        ].join('\n'),
        buildPositionsSection(holdings, totalValue),
        [
            '## Totals',
            `Invested: ${eur(totalInvested)}`,
            `Current value: ${eur(totalValue)}`,
            `Total G/L: ${eur(totalGl)}`,
        ].join('\n'),
        buildEmergencyFundSection(bankBalance, emergencyFundGoalEur),
    ].join('\n\n')
}
