import { describe, expect, it } from 'vitest'
import { CATEGORY_COLOR_KEYS, CATEGORY_COLOR_META } from '@/lib/money/category-colors'

describe('category colors', () => {
    it('has a meta entry for every palette key', () => {
        expect(CATEGORY_COLOR_KEYS).toHaveLength(16)

        for (const key of CATEGORY_COLOR_KEYS) {
            expect(CATEGORY_COLOR_META[key].chartColor).toBe(`var(--color-${key})`)
            expect(CATEGORY_COLOR_META[key].swatchClassName).toBe(`bg-${key}`)
        }
    })
})
