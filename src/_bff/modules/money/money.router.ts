import 'server-only'

import { CREATE_CATEGORY_PROTECTED_CONTROLLER } from '@/_bff/modules/money/create-category/create-category.controller'
import { DELETE_CATEGORY_PROTECTED_CONTROLLER } from '@/_bff/modules/money/delete-category/delete-category.controller'
import { GET_CATEGORIES_PROTECTED_CONTROLLER } from '@/_bff/modules/money/get-categories/get-categories.controller'
import { UPDATE_CATEGORY_PROTECTED_CONTROLLER } from '@/_bff/modules/money/update-category/update-category.controller'
import { router } from '@/_bff/trpc/server'

export const MONEY_ROUTER = router({
    getCategories: GET_CATEGORIES_PROTECTED_CONTROLLER,
    createCategory: CREATE_CATEGORY_PROTECTED_CONTROLLER,
    updateCategory: UPDATE_CATEGORY_PROTECTED_CONTROLLER,
    deleteCategory: DELETE_CATEGORY_PROTECTED_CONTROLLER,
})
