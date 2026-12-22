import { z } from 'zod'
import { BankPurpose } from '@/types/BankConnection'

// Body of the sync cron request: empty for the emergency fund account, `{ purpose }` otherwise
type SyncRequestBody = { purpose?: string } | null | undefined

const syncBodySchema = z.object({ purpose: z.enum(BankPurpose) })

/**
 * Which connections the sync cron should read. The original cron sends an empty body, so
 * anything that is not a valid `{ purpose }` keeps meaning the emergency fund account.
 *
 * @param body - Parsed JSON body of the request, validated here
 */
export function parseSyncPurpose(body: SyncRequestBody): BankPurpose {
    const parsed = syncBodySchema.safeParse(body)

    return parsed.success ? parsed.data.purpose : BankPurpose.EmergencyFund
}
