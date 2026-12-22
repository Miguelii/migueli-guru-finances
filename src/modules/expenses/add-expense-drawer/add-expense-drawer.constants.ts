import type { ExpenseFormValues } from '@/modules/expenses/add-expense-drawer/add-expense-drawer.helpers'

export const EXPENSE_NAME_MAX_LENGTH = 40

// The category defaults to the first expense category once the drawer opens
export const EMPTY_EXPENSE_VALUES: ExpenseFormValues = {
    name: '',
    categoryId: '',
    amount: '',
}
