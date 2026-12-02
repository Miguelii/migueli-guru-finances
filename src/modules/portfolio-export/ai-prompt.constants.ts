import { TickerType } from '@/types/core/TickerType'

export const AI_PROMPT_TYPE_ORDER = [
    TickerType.Crypto,
    TickerType.Etf,
    TickerType.Stock,
    TickerType.Cambio,
] as const

export const AI_PROMPT_OTHER_LABEL = 'Other'

export const AI_PROMPT_INSTRUCTIONS = [
    'You are an experienced financial analyst. Give me a full analysis of my investment portfolio based on the data below.',
    '',
    'Cover at least:',
    '- Diversification and concentration: over-exposure to sectors, geographies, asset classes or single positions. The app has no sector or geography data: infer them from the tickers (for ETFs, look at the index they track).',
    '- Overall portfolio risk and its main sources.',
    '- Performance: unrealised and realised gains/losses, and the positions contributing most to each side.',
    '- Emergency fund: whether it is adequate given the portfolio and the goal.',
    '- Concrete, prioritised suggestions (what to add to, trim, add or keep), with the reasoning for each.',
    '',
    'Respond in European Portuguese (pt-PT), with clear sections.',
].join('\n')

export const AI_PROMPT_PROFILE = [
    '## Investor profile',
    'I am an aggressive investor with a long-term horizon, and I accept high volatility in exchange for higher expected returns.',
    'Do not recommend reducing risk just for its own sake: point out real risks (excessive concentration, correlation, illiquidity), but frame your suggestions around this profile.',
].join('\n')
