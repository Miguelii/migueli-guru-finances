import { createHash } from 'node:crypto'
import { z } from 'zod'
import { pickCategory } from '@/lib/money/pick-category'
import { toMerchantKey } from '@/lib/money/merchant-key'
import { type CategoryRule, CategorySource } from '@/types/Money'

const partySchema = z.object({ name: z.string().nullish() })

// Fields of Enable Banking's transaction used here. Verify against the API reference.
export const transactionSchema = z.object({
    entry_reference: z.string().nullish(),
    transaction_id: z.string().nullish(),
    transaction_amount: z.object({ amount: z.string(), currency: z.string() }),
    credit_debit_indicator: z.enum(['CRDT', 'DBIT']),
    status: z.string(),
    booking_date: z.string().nullish(),
    value_date: z.string().nullish(),
    creditor: partySchema.nullish(),
    debtor: partySchema.nullish(),
    remittance_information: z.array(z.string()).nullish(),
})

export type EnableBankingTransaction = z.infer<typeof transactionSchema>

export type NewTransactionRow = {
    user_id: string
    connection_id: string
    external_id: string
    booking_date: string
    value_date: string | null
    amount: number
    currency: string
    counterparty: string | null
    description: string | null
    merchant_key: string
    category_id: string | null
    category_source: CategorySource | null
}

type MapContext = {
    userId: string
    connectionId: string
    rules: Pick<CategoryRule, 'pattern' | 'categoryId'>[]
}

const BOOKED_STATUS = 'BOOK'

function toSignedAmount(raw: EnableBankingTransaction): number {
    const magnitude = Math.abs(Number(raw.transaction_amount.amount))

    return raw.credit_debit_indicator === 'DBIT' ? -magnitude : magnitude
}

function toCounterparty(raw: EnableBankingTransaction): string | null {
    const party = raw.credit_debit_indicator === 'DBIT' ? raw.creditor : raw.debtor

    return party?.name?.trim() || null
}

function toDescription(raw: EnableBankingTransaction): string | null {
    return raw.remittance_information?.join(' ').trim() || null
}

/**
 * Stable id of a movement: the bank's own reference when present, otherwise a SHA-256 of its
 * content (two identical movements on the same day would then share an id).
 *
 * @param raw - Transaction as returned by Enable Banking
 */
export function toExternalId(raw: EnableBankingTransaction): string {
    if (raw.entry_reference) return raw.entry_reference
    if (raw.transaction_id) return raw.transaction_id

    const content = [
        raw.booking_date ?? raw.value_date ?? '',
        toSignedAmount(raw),
        raw.transaction_amount.currency,
        toCounterparty(raw) ?? '',
        toDescription(raw) ?? '',
    ].join('|')

    return createHash('sha256').update(content).digest('hex')
}

/**
 * Maps an Enable Banking transaction to a `bank_transactions` row, categorized from the rules.
 * Returns null for movements that are not booked or carry no date.
 *
 * @param raw - Transaction as returned by Enable Banking
 * @param ctx - Owner, connection and the user's rules
 */
export function toTransactionRow(
    raw: EnableBankingTransaction,
    ctx: MapContext
): NewTransactionRow | null {
    const bookingDate = raw.booking_date ?? raw.value_date

    if (raw.status !== BOOKED_STATUS || !bookingDate) return null

    const counterparty = toCounterparty(raw)
    const description = toDescription(raw)
    const merchantKey = toMerchantKey(counterparty, description)
    const categoryId = pickCategory(merchantKey, ctx.rules)

    return {
        user_id: ctx.userId,
        connection_id: ctx.connectionId,
        external_id: toExternalId(raw),
        booking_date: bookingDate,
        value_date: raw.value_date ?? null,
        amount: toSignedAmount(raw),
        currency: raw.transaction_amount.currency,
        counterparty,
        description,
        merchant_key: merchantKey,
        category_id: categoryId,
        category_source: categoryId === null ? null : CategorySource.Rule,
    }
}
