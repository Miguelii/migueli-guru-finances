import { Effect } from 'effect'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteCategory } from '@/_bff/modules/money/delete-category/delete-category.service'

const mocks = vi.hoisted(() => ({
    order: new Array<string>(),
    deleteCategoryById: vi.fn(),
    releaseCategoryMovements: vi.fn(),
    applyRules: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/_bff/common/cache/expire-cache-tags.helper', () => ({ expireCacheTags: vi.fn() }))
vi.mock('@/_bff/modules/money/helpers/money-client.helper', () => ({
    createMoneyClient: () => Effect.succeed({}),
}))
vi.mock('@/_bff/modules/money/helpers/read-planned-expenses.helper', () => ({
    readPlannedExpenses: () => Effect.succeed([]),
}))
vi.mock('@/_bff/modules/money/helpers/apply-rules.helper', () => ({
    applyRules: () => {
        mocks.order.push('applyRules')
        mocks.applyRules()
        return Effect.succeed(0)
    },
}))
vi.mock('@/_bff/modules/money/money.repository', () => ({
    deleteCategoryById: (...args: unknown[]) => {
        mocks.order.push('delete')
        return mocks.deleteCategoryById(...args)
    },
    releaseCategoryMovements: (...args: unknown[]) => {
        mocks.order.push('release')
        return mocks.releaseCategoryMovements(...args)
    },
}))

beforeEach(() => {
    vi.resetAllMocks()
    mocks.order.length = 0
    mocks.deleteCategoryById.mockResolvedValue({ data: { id: 'c1' }, error: null })
    mocks.releaseCategoryMovements.mockResolvedValue({ error: null })
})

describe('deleteCategory', () => {
    it('releases the movements of the category, deletes it, then re-runs the rules', async () => {
        await Effect.runPromise(deleteCategory('user-1', 'c1'))

        expect(mocks.releaseCategoryMovements).toHaveBeenCalledWith(
            expect.anything(),
            'user-1',
            'c1'
        )
        expect(mocks.order).toEqual(['release', 'delete', 'applyRules'])
    })
})
