'use client'

import dynamic from 'next/dynamic'

export const LazyRuleDrawer = dynamic(
    () => import('@/modules/money/categories/rule-drawer').then((mod) => mod.RuleDrawer),
    { ssr: false }
)
