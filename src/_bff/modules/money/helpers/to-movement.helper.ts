import type { MovementRow } from '@/_bff/modules/money/money.repository'
import type { Movement } from '@/types/Money'

export function toMovement(row: MovementRow): Movement {
    return {
        id: row.id,
        bookingDate: row.booking_date,
        amount: Number(row.amount),
        currency: row.currency,
        counterparty: row.counterparty,
        description: row.description,
        merchantKey: row.merchant_key,
        categoryId: row.category_id,
        categorySource: row.category_source,
    }
}
