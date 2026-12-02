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

const dateFormatter = new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Lisbon',
})

function eur(value: number): string {
    return formatCurrency(value, Currency.EUR)
}

function share(value: number, total: number): string {
    return formatExportPercentage(total > 0 ? (value / total) * 100 : 0)
}

function formatHoldingLine(holding: HoldingSummary, totalValue: number): string {
    return [
        `- ${holding.symbol}`,
        `Quantidade ${formatQuantity(holding.total_quantity, 10)}`,
        `Custo médio ${formatCurrency(holding.avg_cost_per_share, holding.currency, 5)}`,
        `Investido ${eur(holding.total_invested_eur)}`,
        `Valor atual ${eur(holding.current_value_eur)}`,
        `G/P não realizado ${eur(holding.unrealized_gl_eur)} (${formatExportPercentage(holding.unrealized_gl_eur_pct)})`,
        `G/P realizado ${eur(holding.realized_gl_eur)}`,
        `Peso ${share(holding.current_value_eur, totalValue)}`,
    ].join(' | ')
}

function buildPositionsSection(holdings: HoldingSummary[], totalValue: number): string {
    if (holdings.length === 0) return '## Posições\nSem posições.'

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
                `### ${group.label} (${share(groupValue, totalValue)} do portfólio)`,
                ...group.items.map((holding) => formatHoldingLine(holding, totalValue)),
            ].join('\n'),
        ]
    })

    return ['## Posições', ...sections].join('\n\n')
}

function buildEmergencyFundSection(
    bankBalance: BankBalanceSummary,
    goal: UserSettings['emergencyFundGoalEur']
): string {
    const lines = ['## Fundo de emergência']
    const balance = bankBalance.isConfigured && !bankBalance.loadFailed ? bankBalance.balance : null

    if (!bankBalance.isConfigured) lines.push('Conta bancária não configurada.')
    else if (bankBalance.loadFailed) lines.push('Saldo indisponível (erro ao carregar).')
    else if (balance === null) lines.push('Saldo desconhecido.')
    else lines.push(`Saldo: ${formatCurrency(balance, toDisplayCurrency(bankBalance.currency))}`)

    if (goal === null) {
        lines.push('Sem meta definida.')
    } else {
        lines.push(`Meta: ${eur(goal)}`)
        if (balance !== null) lines.push(`Progresso: ${share(balance, goal)}`)
    }

    return lines.join('\n')
}

/**
 * Builds a self-contained Portuguese prompt asking any AI for a full analysis of the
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
        ['## Contexto', `Data: ${dateFormatter.format(now)}`, 'Moeda base: EUR'].join('\n'),
        buildPositionsSection(holdings, totalValue),
        [
            '## Totais',
            `Investido: ${eur(totalInvested)}`,
            `Valor atual: ${eur(totalValue)}`,
            `G/P total: ${eur(totalGl)}`,
        ].join('\n'),
        buildEmergencyFundSection(bankBalance, emergencyFundGoalEur),
    ].join('\n\n')
}
