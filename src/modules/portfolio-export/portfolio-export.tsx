'use client'

import { useState } from 'react'
import { FileTextIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HEADER_BUTTON_CLASS } from '@/components/app-header/app-header.constants'
import { cn } from '@/lib/utils'
import { useHasOpened } from '@/hooks/use-has-opened'
import { LazyPortfolioExportSheet } from '@/modules/portfolio-export/portfolio-export.lazy'
import type { BankBalanceSummary } from '@/types/BankConnection'
import type { HoldingSummary } from '@/types/Holding'
import type { UserSettings } from '@/types/UserSettings'

type Props = {
    holdings: HoldingSummary[]
    bankBalance: BankBalanceSummary
    emergencyFundGoalEur: UserSettings['emergencyFundGoalEur']
}

export function PortfolioExport({ holdings, bankBalance, emergencyFundGoalEur }: Props) {
    const [open, setOpen] = useState(false)
    const hasOpenedSheet = useHasOpened(open)

    return (
        <>
            <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(true)}
                title="Preview portfolio overview"
                aria-label="Preview portfolio overview"
                className={cn(HEADER_BUTTON_CLASS, 'w-fit')}
            >
                <FileTextIcon className="size-4" />
                <span className="hidden lg:inline">Overview</span>
            </Button>

            {hasOpenedSheet && (
                <LazyPortfolioExportSheet
                    open={open}
                    onOpenChange={setOpen}
                    holdings={holdings}
                    bankBalance={bankBalance}
                    emergencyFundGoalEur={emergencyFundGoalEur}
                />
            )}
        </>
    )
}
