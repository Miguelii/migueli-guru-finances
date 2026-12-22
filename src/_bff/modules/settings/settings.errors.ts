import { tagged } from '@/_bff/common/errors/shared.errors'

// The expense list already holds MAX_MONTHLY_EXPENSES items
// The category does not exist or is not an expense category (e.g. an income category)
export class ExpenseCategoryInvalidError extends tagged('ExpenseCategoryInvalidError') {}

export class ExpenseLimitReachedError extends tagged('ExpenseLimitReachedError') {}
