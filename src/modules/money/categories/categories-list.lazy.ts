'use client'

import dynamic from 'next/dynamic'

export const LazyCategoryDrawer = dynamic(
    () => import('@/modules/money/categories/category-drawer').then((mod) => mod.CategoryDrawer),
    { ssr: false }
)
