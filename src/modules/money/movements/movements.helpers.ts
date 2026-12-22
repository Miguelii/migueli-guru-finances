import { ALL_MOVEMENT_CATEGORIES, NO_MOVEMENT_CATEGORY } from '@/lib/constants/money'
import type { MOVEMENT_DIRECTIONS } from '@/lib/constants/money'
import type { Movement } from '@/types/Money'

export type MovementFilters = {
    // A category id, or ALL_MOVEMENT_CATEGORIES / NO_MOVEMENT_CATEGORY
    categoryId: string
    direction: (typeof MOVEMENT_DIRECTIONS)[number]
    search: string
}

export type MovementDay = {
    date: string
    movements: Movement[]
}

// Lowercase and without accents, so "Ginásio" is found by "ginasio"
function normalize(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

/**
 * Display name of a movement: the counterparty, else the description, else the merchant key.
 *
 * @param movement - Movement to name.
 */
export function getMovementLabel(movement: Movement): string {
    return (
        movement.counterparty ??
        movement.description ??
        (movement.merchantKey === '' ? 'Unknown merchant' : movement.merchantKey)
    )
}

export function filterMovements(movements: Movement[], filters: MovementFilters): Movement[] {
    const search = normalize(filters.search)

    return movements.filter((movement) => {
        if (filters.categoryId === NO_MOVEMENT_CATEGORY && movement.categoryId !== null) {
            return false
        }

        if (
            filters.categoryId !== ALL_MOVEMENT_CATEGORIES &&
            filters.categoryId !== NO_MOVEMENT_CATEGORY &&
            movement.categoryId !== filters.categoryId
        ) {
            return false
        }

        if (filters.direction === 'in' && movement.amount <= 0) return false
        if (filters.direction === 'out' && movement.amount >= 0) return false

        if (search === '') return true

        return normalize(`${movement.counterparty ?? ''} ${movement.description ?? ''}`).includes(
            search
        )
    })
}

/**
 * Movements grouped by booking day, newest day first. The order inside a day is kept.
 *
 * @param movements - Movements to group.
 */
export function groupByDay(movements: Movement[]): MovementDay[] {
    const days = new Map<string, Movement[]>()

    for (const movement of movements) {
        days.set(movement.bookingDate, [...(days.get(movement.bookingDate) ?? []), movement])
    }

    return [...days.entries()]
        .toSorted(([a], [b]) => b.localeCompare(a))
        .map(([date, dayMovements]) => ({ date, movements: dayMovements }))
}
