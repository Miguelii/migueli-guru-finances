import { describe, expect, it } from 'vitest'
import { ALL_MOVEMENT_CATEGORIES, NO_MOVEMENT_CATEGORY } from '@/lib/constants/money'
import {
    filterMovements,
    getMovementLabel,
    groupByDay,
    type MovementFilters,
} from '@/modules/money/movements/movements.helpers'
import type { Movement } from '@/types/Money'

const movement = (overrides: Partial<Movement> = {}): Movement => ({
    id: 'm1',
    bookingDate: '2026-12-10',
    amount: -10,
    currency: 'EUR',
    counterparty: 'Continente',
    description: null,
    merchantKey: 'continente',
    categoryId: null,
    categorySource: null,
    ...overrides,
})

const NO_FILTERS: MovementFilters = {
    categoryId: ALL_MOVEMENT_CATEGORIES,
    direction: 'all',
    search: '',
}

const MOVEMENTS = [
    movement({ id: 'food', categoryId: 'food-id' }),
    movement({ id: 'none', counterparty: 'Padaria Sao Joao', merchantKey: 'padaria' }),
    movement({ id: 'salary', amount: 1500, counterparty: 'Employer', categoryId: 'salary-id' }),
]

const ids = (movements: Movement[]) => movements.map(({ id }) => id)

describe('filterMovements', () => {
    it('keeps everything without filters', () => {
        expect(ids(filterMovements(MOVEMENTS, NO_FILTERS))).toEqual(['food', 'none', 'salary'])
    })

    it('"none" returns only uncategorized movements', () => {
        expect(
            ids(filterMovements(MOVEMENTS, { ...NO_FILTERS, categoryId: NO_MOVEMENT_CATEGORY }))
        ).toEqual(['none'])
    })

    it('filters by category id', () => {
        expect(ids(filterMovements(MOVEMENTS, { ...NO_FILTERS, categoryId: 'food-id' }))).toEqual([
            'food',
        ])
    })

    it('"in" keeps positive amounts and "out" the negative ones', () => {
        expect(ids(filterMovements(MOVEMENTS, { ...NO_FILTERS, direction: 'in' }))).toEqual([
            'salary',
        ])
        expect(ids(filterMovements(MOVEMENTS, { ...NO_FILTERS, direction: 'out' }))).toEqual([
            'food',
            'none',
        ])
    })

    it('searches the counterparty case- and accent-insensitively', () => {
        expect(ids(filterMovements(MOVEMENTS, { ...NO_FILTERS, search: 'SÃO joão' }))).toEqual([
            'none',
        ])
    })

    it('searches the description too', () => {
        const withDescription = [movement({ id: 'd', counterparty: null, description: 'Ginásio' })]

        expect(ids(filterMovements(withDescription, { ...NO_FILTERS, search: 'ginasio' }))).toEqual(
            ['d']
        )
    })

    it('ignores a search made only of spaces', () => {
        expect(filterMovements(MOVEMENTS, { ...NO_FILTERS, search: '   ' })).toHaveLength(3)
    })
})

describe('groupByDay', () => {
    it('puts the newest day first and keeps the order inside a day', () => {
        const groups = groupByDay([
            movement({ id: 'a', bookingDate: '2026-12-02' }),
            movement({ id: 'b', bookingDate: '2026-12-09' }),
            movement({ id: 'c', bookingDate: '2026-12-02' }),
        ])

        expect(groups.map(({ date }) => date)).toEqual(['2026-12-09', '2026-12-02'])
        expect(ids(groups[1]?.movements ?? [])).toEqual(['a', 'c'])
    })

    it('returns no groups without movements', () => {
        expect(groupByDay([])).toEqual([])
    })
})

describe('getMovementLabel', () => {
    it('prefers the counterparty, then the description, then the merchant key', () => {
        expect(getMovementLabel(movement())).toBe('Continente')
        expect(getMovementLabel(movement({ counterparty: null, description: 'Rent' }))).toBe('Rent')
        expect(
            getMovementLabel(movement({ counterparty: null, description: null, merchantKey: 'x' }))
        ).toBe('x')
        expect(
            getMovementLabel(movement({ counterparty: null, description: null, merchantKey: '' }))
        ).toBe('Unknown merchant')
    })
})
