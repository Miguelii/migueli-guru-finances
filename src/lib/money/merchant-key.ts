// Card and transfer boilerplate that says nothing about the merchant. Refine from real data
// after the first sync. Multi-word tokens are matched as whole phrases.
const MERCHANT_NOISE_TOKENS: readonly string[] = [
    'compra',
    'pagamento',
    'pag',
    'mb way',
    'mbway',
    'trf',
    'transf',
    'lev',
    'ref',
    'pt',
]

const NOISE_PATTERNS = MERCHANT_NOISE_TOKENS.toSorted((a, b) => b.length - a.length).map(
    (token) => new RegExp(String.raw`\b${token}\b`, 'gu')
)

// Same bound as the CHECK on category_rules.pattern: a longer key could never become a rule
const MERCHANT_KEY_MAX_LENGTH = 80

/**
 * Normalizes the merchant of a bank movement into a stable key used to match rules:
 * lowercase, no accents, no digits or punctuation, no card/transfer noise words.
 * The counterparty wins; the description is the fallback when it is missing or blank.
 *
 * @param counterparty - Creditor or debtor name as sent by the bank
 * @param description - Remittance information joined into one string
 */
export function toMerchantKey(counterparty: string | null, description: string | null): string {
    const source = counterparty?.trim() ? counterparty : (description ?? '')

    const letters = source
        .normalize('NFD')
        .replaceAll(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replaceAll(/[^a-z]+/gu, ' ')

    return NOISE_PATTERNS.reduce((text, pattern) => text.replaceAll(pattern, ' '), letters)
        .replaceAll(/\s+/gu, ' ')
        .trim()
        .slice(0, MERCHANT_KEY_MAX_LENGTH)
        .trim()
}
