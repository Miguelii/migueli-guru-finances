'use client'

import dynamic from 'next/dynamic'

export const LazyMovementDrawer = dynamic(
    () => import('@/modules/money/movements/movement-drawer').then((mod) => mod.MovementDrawer),
    { ssr: false }
)
