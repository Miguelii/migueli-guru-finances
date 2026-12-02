import { TickerType } from '@/types/core/TickerType'

export const AI_PROMPT_TYPE_ORDER = [
    TickerType.Crypto,
    TickerType.Etf,
    TickerType.Stock,
    TickerType.Cambio,
] as const

export const AI_PROMPT_OTHER_LABEL = 'Outros'

export const AI_PROMPT_INSTRUCTIONS = [
    'És um analista financeiro experiente. Faz uma análise completa do meu portfólio de investimentos com base nos dados abaixo.',
    '',
    'Cobre, pelo menos:',
    '- Diversificação e concentração: exposição excessiva a setores, geografias, classes de ativos ou posições individuais. A app não tem dados de setor nem de geografia: deduz-os a partir dos tickers (ETFs incluídos, olhando para o índice que replicam).',
    '- Risco global do portfólio e principais fontes de risco.',
    '- Desempenho: ganhos/perdas não realizados e realizados, e as posições que mais contribuem para cada lado.',
    '- Fundo de emergência: se é adequado face ao portfólio e à meta.',
    '- Sugestões concretas e priorizadas (o que reforçar, reduzir, acrescentar ou manter), com a razão de cada uma.',
    '',
    'Responde em português de Portugal, com secções claras.',
].join('\n')

export const AI_PROMPT_PROFILE = [
    '## Perfil do investidor',
    'Sou um investidor agressivo, com horizonte de longo prazo, e aceito volatilidade elevada em troca de maior retorno esperado.',
    'Não recomendes reduzir o risco só por reduzir: aponta riscos reais (concentração excessiva, correlação, falta de liquidez), mas enquadra as sugestões neste perfil.',
].join('\n')
