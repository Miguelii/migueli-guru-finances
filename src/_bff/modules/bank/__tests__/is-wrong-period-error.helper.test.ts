import { describe, it, expect, vi } from 'vitest'
import { isWrongPeriodError } from '@/_bff/modules/bank/helpers/is-wrong-period-error.helper'
import {
    EnableBankingRateLimitError,
    EnableBankingRequestError,
} from '@/_bff/modules/bank/bank.errors'
import { ErrorCode } from '@/_bff/common/errors/error-codes'

vi.mock('server-only', () => ({}))

const requestError = (body: string) =>
    new EnableBankingRequestError({
        cause: { status: 422, path: '/accounts/a/transactions', body },
        error_hash: ErrorCode.BANK_TRANSACTIONS_REQUEST,
    })

describe('isWrongPeriodError', () => {
    it('is true when the bank rejects the requested transactions period', () => {
        const body = JSON.stringify({ code: 422, error: 'WRONG_TRANSACTIONS_PERIOD' })

        expect(isWrongPeriodError(requestError(body))).toBe(true)
    })

    it('is false for another request error', () => {
        expect(isWrongPeriodError(requestError('{"error":"ASPSP_ERROR"}'))).toBe(false)
    })

    it('is false for a request error without a readable cause', () => {
        const error = new EnableBankingRequestError({
            cause: null,
            error_hash: ErrorCode.BANK_TRANSACTIONS_REQUEST,
        })

        expect(isWrongPeriodError(error)).toBe(false)
    })

    it('is false for an error of another kind', () => {
        const error = new EnableBankingRateLimitError({
            cause: { status: 429, path: '/x', body: 'WRONG_TRANSACTIONS_PERIOD' },
            error_hash: ErrorCode.BANK_TRANSACTIONS_REQUEST,
        })

        expect(isWrongPeriodError(error)).toBe(false)
    })
})
