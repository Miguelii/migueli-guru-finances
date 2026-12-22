// One recurring monthly expense, stored in `user_settings.monthly_expenses`
export type Expense = {
    id: string
    name: string
    amountEur: number
    // `expense_categories.id`: categories are managed by the user, see `src/types/Money.ts`
    categoryId: string
}
