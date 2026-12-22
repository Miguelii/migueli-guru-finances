import { Effect } from 'effect'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { updateMovementCategory } from '@/_bff/modules/money/update-movement-category/update-movement-category.service'

const mocks = vi.hoisted(() => ({
    selectMovementForUpdate: vi.fn(),
    updateMovementCategoryById: vi.fn(),
    upsertRule: vi.fn(),
    applyRules: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/_bff/common/cache/expire-cache-tags.helper', () => ({ expireCacheTags: vi.fn() }))
vi.mock('@/_bff/modules/money/helpers/money-client.helper', () => ({
    createMoneyClient: () => Effect.succeed({}),
}))
vi.mock('@/_bff/modules/money/helpers/apply-rules.helper', () => ({
    applyRules: (...args: unknown[]) => {
        mocks.applyRules(...args)
        return Effect.succeed(0)
    },
}))
vi.mock('@/_bff/modules/money/money.repository', () => ({
    selectMovementForUpdate: mocks.selectMovementForUpdate,
    updateMovementCategoryById: mocks.updateMovementCategoryById,
    upsertRule: mocks.upsertRule,
}))

const ID = '6f1c1c0e-1111-4a6e-8a5e-000000000001'

beforeEach(() => {
    vi.resetAllMocks()
    mocks.selectMovementForUpdate.mockResolvedValue({
        data: { id: ID, merchant_key: 'continente' },
        error: null,
    })
    mocks.updateMovementCategoryById.mockResolvedValue({ error: null })
})

describe('updateMovementCategory', () => {
    it('keeps a cleared category manual so a later rule change does not bring it back', async () => {
        await Effect.runPromise(
            updateMovementCategory('user-1', { id: ID, categoryId: null, createRule: false })
        )

        expect(mocks.updateMovementCategoryById).toHaveBeenCalledWith(
            expect.anything(),
            'user-1',
            ID,
            { categoryId: null, categorySource: 'MANUAL' }
        )
    })
})
