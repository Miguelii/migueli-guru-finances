import { describe, expect, it } from 'vitest'
import { toUserSettings } from '@/_bff/modules/settings/helpers/to-user-settings.helper'
import { storedExpensesSchema } from '@/_bff/modules/settings/settings.dto'

const HOUSING_ID = '6f1c1c0e-1111-4a6e-8a5e-000000000001'
const HEALTH_ID = '6f1c1c0e-1111-4a6e-8a5e-000000000002'

const RENT = { id: 'a', name: 'Rent', amountEur: 750, categoryId: HOUSING_ID }

describe('toUserSettings', () => {
    it('returns unset values without a stored row', () => {
        expect(toUserSettings(null)).toEqual({
            netMonthlySalaryEur: null,
            emergencyFundGoalEur: null,
            monthlyExpenses: [],
        })
    })

    it('reads the stored values, including numeric strings and null columns', () => {
        expect(
            toUserSettings({
                user_id: 'user',
                net_monthly_salary_eur: '2577.2',
                emergency_fund_goal_eur: null,
                monthly_expenses: [RENT],
                updated_at: '',
            })
        ).toEqual({
            netMonthlySalaryEur: 2577.2,
            emergencyFundGoalEur: null,
            monthlyExpenses: [RENT],
        })
    })
})

describe('storedExpensesSchema', () => {
    it('drops items with an unexpected shape', () => {
        expect(
            storedExpensesSchema.parse([
                RENT,
                { id: 'b', name: 'Gym', amountEur: -5, categoryId: HEALTH_ID },
                { name: 'No id', amountEur: 10, categoryId: HEALTH_ID },
                'garbage',
            ])
        ).toEqual([RENT])
    })

    it('keeps an item without a valid categoryId so it shows as Uncategorized', () => {
        expect(
            storedExpensesSchema.parse([{ id: 'c', name: 'Old', amountEur: 12, categoryId: null }])
        ).toEqual([{ id: 'c', name: 'Old', amountEur: 12, categoryId: '' }])
        expect(storedExpensesSchema.parse([{ id: 'd', name: 'Older', amountEur: 5 }])).toEqual([
            { id: 'd', name: 'Older', amountEur: 5, categoryId: '' },
        ])
    })

    it('returns an empty list for anything but an array', () => {
        expect(storedExpensesSchema.parse(null)).toEqual([])
        expect(storedExpensesSchema.parse({})).toEqual([])
    })
})
