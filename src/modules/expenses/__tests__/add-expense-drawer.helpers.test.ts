import { describe, expect, it } from 'vitest'
import {
    toCategoryItems,
    toExpensePayload,
} from '@/modules/expenses/add-expense-drawer/add-expense-drawer.helpers'
import { type Category, CategoryKind } from '@/types/Money'

const categories: Category[] = [
    { id: 'food', name: 'Food', color: 'category-3', kind: CategoryKind.Expense },
    { id: 'salary', name: 'Salary', color: 'category-14', kind: CategoryKind.Income },
    { id: 'gym', name: 'Gym', color: 'category-2', kind: CategoryKind.Expense },
]

describe('toCategoryItems', () => {
    it('lists only expense categories with their swatch class', () => {
        expect(toCategoryItems(categories)).toEqual([
            { value: 'food', label: 'Food', swatchClassName: 'bg-category-3' },
            { value: 'gym', label: 'Gym', swatchClassName: 'bg-category-2' },
        ])
    })
})

describe('toExpensePayload', () => {
    it('builds the addExpense payload with the category id', () => {
        expect(toExpensePayload({ name: ' Rent ', categoryId: 'food', amount: '750,5' })).toEqual({
            name: 'Rent',
            categoryId: 'food',
            amountEur: 750.5,
        })
    })

    it('returns null without a category or with an invalid amount', () => {
        expect(toExpensePayload({ name: 'Rent', categoryId: '', amount: '750' })).toBeNull()
        expect(toExpensePayload({ name: 'Rent', categoryId: 'food', amount: '0' })).toBeNull()
    })
})
