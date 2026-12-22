import 'server-only'

import { CREATE_CATEGORY_PROTECTED_CONTROLLER } from '@/_bff/modules/money/create-category/create-category.controller'
import { DELETE_CATEGORY_PROTECTED_CONTROLLER } from '@/_bff/modules/money/delete-category/delete-category.controller'
import { DELETE_RULE_PROTECTED_CONTROLLER } from '@/_bff/modules/money/delete-rule/delete-rule.controller'
import { GET_CATEGORIES_PROTECTED_CONTROLLER } from '@/_bff/modules/money/get-categories/get-categories.controller'
import { GET_MOVEMENT_MONTHS_PROTECTED_CONTROLLER } from '@/_bff/modules/money/get-movement-months/get-movement-months.controller'
import { GET_MOVEMENTS_PROTECTED_CONTROLLER } from '@/_bff/modules/money/get-movements/get-movements.controller'
import { GET_OVERVIEW_PROTECTED_CONTROLLER } from '@/_bff/modules/money/get-overview/get-overview.controller'
import { GET_RULES_PROTECTED_CONTROLLER } from '@/_bff/modules/money/get-rules/get-rules.controller'
import { UPDATE_CATEGORY_PROTECTED_CONTROLLER } from '@/_bff/modules/money/update-category/update-category.controller'
import { UPDATE_MOVEMENT_CATEGORY_PROTECTED_CONTROLLER } from '@/_bff/modules/money/update-movement-category/update-movement-category.controller'
import { UPDATE_RULE_PROTECTED_CONTROLLER } from '@/_bff/modules/money/update-rule/update-rule.controller'
import { router } from '@/_bff/trpc/server'

export const MONEY_ROUTER = router({
    getCategories: GET_CATEGORIES_PROTECTED_CONTROLLER,
    createCategory: CREATE_CATEGORY_PROTECTED_CONTROLLER,
    updateCategory: UPDATE_CATEGORY_PROTECTED_CONTROLLER,
    deleteCategory: DELETE_CATEGORY_PROTECTED_CONTROLLER,
    getMovements: GET_MOVEMENTS_PROTECTED_CONTROLLER,
    getMovementMonths: GET_MOVEMENT_MONTHS_PROTECTED_CONTROLLER,
    updateMovementCategory: UPDATE_MOVEMENT_CATEGORY_PROTECTED_CONTROLLER,
    getOverview: GET_OVERVIEW_PROTECTED_CONTROLLER,
    getRules: GET_RULES_PROTECTED_CONTROLLER,
    updateRule: UPDATE_RULE_PROTECTED_CONTROLLER,
    deleteRule: DELETE_RULE_PROTECTED_CONTROLLER,
})
