import { describe, expect, it } from 'vitest'
import { pickCategory, recomputeCategories } from '@/lib/money/pick-category'
import { CategorySource } from '@/types/Money'

const rules = [
    { pattern: 'continente', categoryId: 'food' },
    { pattern: 'continente modelo', categoryId: 'groceries' },
    { pattern: 'ginasio', categoryId: 'gym' },
]

describe('pickCategory', () => {
    it('matches a rule whose pattern is contained in the merchant key', () => {
        expect(pickCategory('ginasio holmes place', rules)).toBe('gym')
    })

    it('prefers the longest matching pattern', () => {
        expect(pickCategory('continente modelo', rules)).toBe('groceries')
    })

    it('returns null when no rule matches', () => {
        expect(pickCategory('unknown shop', rules)).toBeNull()
    })

    it('never matches with an empty pattern', () => {
        expect(pickCategory('anything', [{ pattern: '', categoryId: 'x' }])).toBeNull()
    })
})

describe('recomputeCategories', () => {
    const base = { categoryId: null, categorySource: null }

    it('never returns manual movements', () => {
        const result = recomputeCategories(
            [
                {
                    id: 'm1',
                    merchantKey: 'ginasio',
                    categoryId: 'other',
                    categorySource: CategorySource.Manual,
                },
            ],
            rules
        )

        expect(result).toEqual([])
    })

    it('clears a rule movement whose rule was deleted', () => {
        const result = recomputeCategories(
            [
                {
                    id: 'm1',
                    merchantKey: 'padaria',
                    categoryId: 'food',
                    categorySource: CategorySource.Rule,
                },
            ],
            rules
        )

        expect(result).toEqual([{ id: 'm1', categoryId: null, categorySource: null }])
    })

    it('categorizes an uncategorized movement that now matches', () => {
        const result = recomputeCategories([{ id: 'm1', merchantKey: 'ginasio x', ...base }], rules)

        expect(result).toEqual([
            { id: 'm1', categoryId: 'gym', categorySource: CategorySource.Rule },
        ])
    })

    it('does not return unchanged movements', () => {
        const result = recomputeCategories(
            [
                {
                    id: 'm1',
                    merchantKey: 'ginasio x',
                    categoryId: 'gym',
                    categorySource: CategorySource.Rule,
                },
                { id: 'm2', merchantKey: 'nothing', ...base },
            ],
            rules
        )

        expect(result).toEqual([])
    })

    it('leaves a movement with an empty merchant key uncategorized', () => {
        const result = recomputeCategories(
            [{ id: 'm1', merchantKey: '', ...base }],
            [{ pattern: '', categoryId: 'x' }]
        )

        expect(result).toEqual([])
    })
})
