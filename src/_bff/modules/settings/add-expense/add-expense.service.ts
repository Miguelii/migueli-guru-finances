import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { CreateSbClientError } from '@/_bff/common/errors/shared.errors'
import { createDBServerClient } from '@/_bff/common/db/db.utils'
import { runQuery } from '@/_bff/common/db/run-query.helper'
import { readUserExpenses } from '@/_bff/modules/settings/helpers/read-user-expenses.helper'
import { writeUserExpenses } from '@/_bff/modules/settings/helpers/write-user-expenses.helper'
import { MAX_MONTHLY_EXPENSES } from '@/_bff/modules/settings/settings.constants'
import type { AddExpenseProps } from '@/_bff/modules/settings/settings.dto'
import {
    ExpenseCategoryInvalidError,
    ExpenseLimitReachedError,
} from '@/_bff/modules/settings/settings.errors'
import { selectCategoryKind } from '@/_bff/modules/settings/settings.repository'
import { CategoryKind } from '@/types/Money'
import { Effect } from 'effect'

export const addExpense = Effect.fn('addExpense')(function* (
    userId: string,
    props: AddExpenseProps
) {
    const bd = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.SETTINGS_DB_CLIENT }),
    })

    // Planned expenses only use expense categories (an income category makes no sense here)
    const category = yield* runQuery(ErrorCode.SETTINGS_EXPENSES_READ_QUERY, () =>
        selectCategoryKind(bd, userId, props.categoryId)
    )

    if (category?.kind !== CategoryKind.Expense) {
        return yield* new ExpenseCategoryInvalidError({
            cause: { categoryId: props.categoryId },
            error_hash: ErrorCode.SETTINGS_EXPENSE_CATEGORY_INVALID,
        })
    }

    const expenses = yield* readUserExpenses(bd, userId)

    if (expenses.length >= MAX_MONTHLY_EXPENSES) {
        return yield* new ExpenseLimitReachedError({
            cause: { count: expenses.length },
            error_hash: ErrorCode.SETTINGS_EXPENSES_WRITE_QUERY,
        })
    }

    yield* writeUserExpenses(bd, userId, [...expenses, { ...props, id: crypto.randomUUID() }])
})
