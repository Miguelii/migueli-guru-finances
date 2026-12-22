import type { Metadata } from 'next'
import { createCaller } from '@/_bff/trpc/caller'
import { CategoriesList } from '@/modules/money/categories/categories-list'
import { RulesList } from '@/modules/money/categories/rules-list'

export const metadata: Metadata = {
    title: 'Categories | Money | Migueli Guru Finances',
}

export default async function MoneyCategoriesPage() {
    const trpc = await createCaller()

    const [categories, rules] = await Promise.all([
        trpc.money.getCategories(),
        trpc.money.getRules(),
    ])

    return (
        <main className="mb-24 flex min-w-0 flex-col gap-6" id="main">
            <CategoriesList categories={categories} />
            <RulesList rules={rules} categories={categories} />
        </main>
    )
}
