import { describe, expect, it } from 'vitest'
import { getPageTitle } from '@/components/app-header/page-heading.helpers'
import { POSITIONS_ROUTE_PATH, PRIVATE_ROUTE_PATH, YEAR_REVIEW_ROUTE_PATH } from '@/lib/constants'

describe('getPageTitle', () => {
    it('returns null on the dashboard', () => {
        expect(getPageTitle(PRIVATE_ROUTE_PATH)).toBeNull()
    })

    it('returns the navigation title of a page', () => {
        expect(getPageTitle(POSITIONS_ROUTE_PATH)).toBe('Positions')
        expect(getPageTitle(YEAR_REVIEW_ROUTE_PATH)).toBe('SpotifyIshWrapp')
    })

    it('returns null for routes outside the navigation', () => {
        expect(getPageTitle('/portfolio/unknown')).toBeNull()
    })
})

describe('getPageTitle for the money tabs', () => {
    it('titles every tab of the money page "Money"', () => {
        expect(getPageTitle('/portfolio/overview')).toBe('Money')
        expect(getPageTitle('/portfolio/emergency-fund')).toBe('Money')
    })
})
