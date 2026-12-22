import { Effect, Result } from 'effect'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addExpense } from '@/_bff/modules/settings/add-expense/add-expense.service'

const mocks = vi.hoisted(() => ({
    createDBServerClient: vi.fn(),
    selectCategoryKind: vi.fn(),
    writeUserExpenses: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/_bff/common/db/db.utils', () => ({
    createDBServerClient: mocks.createDBServerClient,
}))
vi.mock('@/_bff/modules/settings/settings.repository', () => ({
    selectCategoryKind: mocks.selectCategoryKind,
}))
vi.mock('@/_bff/modules/settings/helpers/read-user-expenses.helper', () => ({
    readUserExpenses: () => Effect.succeed([]),
}))
vi.mock('@/_bff/modules/settings/helpers/write-user-expenses.helper', () => ({
    writeUserExpenses: (...args: unknown[]) => {
        mocks.writeUserExpenses(...args)
        return Effect.void
    },
}))

const CATEGORY_ID = '6f1c1c0e-1111-4a6e-8a5e-000000000001'
const props = { name: 'Rent', amountEur: 750, categoryId: CATEGORY_ID }

const run = () => Effect.runPromise(Effect.result(addExpense('user-1', props)))

beforeEach(() => {
    vi.resetAllMocks()
    mocks.createDBServerClient.mockResolvedValue({})
})

describe('addExpense category check', () => {
    it('stores an expense of an expense category', async () => {
        mocks.selectCategoryKind.mockResolvedValue({ data: { kind: 'EXPENSE' }, error: null })

        const result = await run()

        expect(Result.isSuccess(result)).toBe(true)
        expect(mocks.writeUserExpenses).toHaveBeenCalledTimes(1)
    })

    it('rejects an income category', async () => {
        mocks.selectCategoryKind.mockResolvedValue({ data: { kind: 'INCOME' }, error: null })

        const result = await run()

        expect(Result.isFailure(result) && result.failure._tag).toBe('ExpenseCategoryInvalidError')
        expect(mocks.writeUserExpenses).not.toHaveBeenCalled()
    })

    it('rejects a category that does not exist', async () => {
        mocks.selectCategoryKind.mockResolvedValue({ data: null, error: null })

        const result = await run()

        expect(Result.isFailure(result) && result.failure._tag).toBe('ExpenseCategoryInvalidError')
    })
})
