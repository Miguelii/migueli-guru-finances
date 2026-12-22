import { tagged } from '@/_bff/common/errors/shared.errors'

// UNIQUE (user_id, lower(name)) on expense_categories
export class CategoryNameTakenError extends tagged('CategoryNameTakenError') {}
// A planned monthly expense still uses the category
export class CategoryInUseError extends tagged('CategoryInUseError') {}
export class CategoryNotFoundError extends tagged('CategoryNotFoundError') {}
export class MovementNotFoundError extends tagged('MovementNotFoundError') {}
// The merchant key is empty, a rule with it would match every movement
export class RulePatternEmptyError extends tagged('RulePatternEmptyError') {}
export class RuleNotFoundError extends tagged('RuleNotFoundError') {}
// UNIQUE (user_id, pattern) on category_rules
export class RulePatternTakenError extends tagged('RulePatternTakenError') {}
