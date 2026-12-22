import { Effect, Result } from 'effect'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SbClient } from '@/_bff/common/db/types'
import { applyRules } from '@/_bff/modules/money/helpers/apply-rules.helper'
import { expireCacheTags } from '@/_bff/common/cache/expire-cache-tags.helper'

const repository = vi.hoisted(() => ({
    selectMovementsForRecompute: vi.fn(),
    selectRules: vi.fn(),
    updateMovementsCategory: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/_bff/common/cache/expire-cache-tags.helper', () => ({ expireCacheTags: vi.fn() }))
vi.mock('@/_bff/modules/money/money.repository', () => repository)

// SAFETY: the repository is mocked, so the client is never read
const client = {} as SbClient

const movement = (
    id: string,
    merchantKey: string,
    categoryId: string | null = null,
    categorySource: 'RULE' | 'MANUAL' | null = null
) => ({
    id,
    merchant_key: merchantKey,
    category_id: categoryId,
    category_source: categorySource,
})

const gymRule = { id: 'r1', pattern: 'ginasio', category_id: 'gym' }

beforeEach(() => {
    vi.resetAllMocks()
    repository.selectRules.mockResolvedValue({ data: [gymRule], error: null })
    repository.updateMovementsCategory.mockResolvedValue({ error: null })
})

const run = () => Effect.runPromise(Effect.result(applyRules(client, 'user-1')))

describe('applyRules', () => {
    it('updates the changed movements in one call per target category', async () => {
        repository.selectMovementsForRecompute.mockResolvedValue([
            movement('m1', 'ginasio a'),
            movement('m2', 'ginasio b'),
            movement('m3', 'padaria', 'food', 'RULE'),
            movement('m4', 'ginasio c', 'other', 'MANUAL'),
        ])

        const result = await run()

        expect(Result.isSuccess(result) && result.success).toBe(3)
        expect(repository.updateMovementsCategory).toHaveBeenCalledTimes(2)
        expect(repository.updateMovementsCategory).toHaveBeenCalledWith(
            client,
            'user-1',
            ['m1', 'm2'],
            { categoryId: 'gym', categorySource: 'RULE' }
        )
        expect(repository.updateMovementsCategory).toHaveBeenCalledWith(client, 'user-1', ['m3'], {
            categoryId: null,
            categorySource: null,
        })
        expect(expireCacheTags).toHaveBeenCalledWith('getMovements:user-1')
    })

    it('writes nothing and returns 0 when no movement changes', async () => {
        repository.selectMovementsForRecompute.mockResolvedValue([
            movement('m1', 'ginasio a', 'gym', 'RULE'),
            movement('m2', 'unknown'),
        ])

        const result = await run()

        expect(Result.isSuccess(result) && result.success).toBe(0)
        expect(repository.updateMovementsCategory).not.toHaveBeenCalled()
        expect(expireCacheTags).not.toHaveBeenCalled()
    })

    it('keeps a movement with an empty merchant key uncategorized', async () => {
        repository.selectMovementsForRecompute.mockResolvedValue([movement('m1', '')])
        repository.selectRules.mockResolvedValue({
            data: [{ id: 'r2', pattern: '', category_id: 'gym' }],
            error: null,
        })

        const result = await run()

        expect(Result.isSuccess(result) && result.success).toBe(0)
        expect(repository.updateMovementsCategory).not.toHaveBeenCalled()
    })

    it('fails when an update fails', async () => {
        repository.selectMovementsForRecompute.mockResolvedValue([movement('m1', 'ginasio a')])
        repository.updateMovementsCategory.mockResolvedValue({ error: { message: 'boom' } })

        const result = await run()

        expect(Result.isFailure(result) && result.failure._tag).toBe('SbQueryError')
    })
})
