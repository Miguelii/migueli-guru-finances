import { z } from 'zod'

const WRONG_PERIOD_CODE = 'WRONG_TRANSACTIONS_PERIOD'

const wrongPeriodErrorSchema = z.object({
    _tag: z.literal('EnableBankingRequestError'),
    cause: z.object({ body: z.string().includes(WRONG_PERIOD_CODE) }),
})

type FailureLike = { _tag: string; cause?: unknown }

/**
 * Whether the bank refused the requested transactions window (422 `WRONG_TRANSACTIONS_PERIOD`),
 * e.g. a bank that only serves 90 days of history.
 *
 * @param error - Failure of a transactions read
 */
export function isWrongPeriodError(error: FailureLike): boolean {
    return wrongPeriodErrorSchema.safeParse(error).success
}
