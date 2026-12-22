import type { RuleRow } from '@/modules/money/categories/categories.helpers'

export type RuleFormValues = {
    pattern: string
    categoryId: string
}

/**
 * Form values for the rule being edited.
 *
 * @param rule - Rule to edit, `null` while the drawer is closed.
 */
export function getRuleFormValues(rule: RuleRow | null): RuleFormValues {
    return { pattern: rule?.pattern ?? '', categoryId: rule?.categoryId ?? '' }
}
