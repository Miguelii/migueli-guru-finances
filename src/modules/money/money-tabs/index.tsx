'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import { MONEY_TABS } from '@/modules/money/money-tabs/money-tabs.constants'
import { buildTabHref, getActiveMoneyTab } from '@/modules/money/money-tabs/money-tabs.helpers'

// One route per tab: plain links, so each tab only loads its own data
export function MoneyTabs() {
    const activeHref = getActiveMoneyTab(usePathname())
    const searchParams = useSearchParams()

    return (
        <nav aria-label="Money sections" className="-mx-1 overflow-x-auto px-1">
            <ul className="flex w-max gap-1 rounded-lg bg-muted p-[3px]">
                {MONEY_TABS.map(({ title, href }) => {
                    const isActive = href === activeHref

                    return (
                        <li key={href}>
                            <Link
                                href={buildTabHref(href, searchParams)}
                                prefetch={true}
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(
                                    'inline-flex h-9 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none md:h-7',
                                    { 'bg-background text-foreground shadow-sm': isActive }
                                )}
                            >
                                {title}
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </nav>
    )
}
