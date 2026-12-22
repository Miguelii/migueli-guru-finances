import { describe, expect, it } from 'vitest'
import { toRedirectHref } from '@/lib/money/redirect-href'

describe('toRedirectHref', () => {
    it('keeps the query string of the old URL', () => {
        expect(
            toRedirectHref('/portfolio/money/expenses', { hide_prices: 'true', bank: 'connected' })
        ).toBe('/portfolio/money/expenses?hide_prices=true&bank=connected')
    })

    it('repeats a param that came as a list and skips empty ones', () => {
        expect(toRedirectHref('/x', { a: ['1', '2'], b: undefined })).toBe('/x?a=1&a=2')
    })

    it('adds nothing without params', () => {
        expect(toRedirectHref('/x', {})).toBe('/x')
    })
})
