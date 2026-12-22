import type { Metadata } from 'next'
import { createCaller } from '@/_bff/trpc/caller'
import { searchParamsCache } from '@/lib/core/searchParams'
import { buildMonthOptions, currentMonthKey } from '@/lib/money/month'
import { BankPurpose } from '@/types/BankConnection'
import { CheckingAccountState } from '@/modules/money/checking-account/checking-account-state'
import { MonthPicker } from '@/modules/money/month-picker'
import { MovementsFilters } from '@/modules/money/movements/movements-filters'
import { MovementsList } from '@/modules/money/movements/movements-list'

export const metadata: Metadata = {
    title: 'Movements | Money | Migueli Guru Finances',
}

type Props = PageProps<'/portfolio/money/movements'>

export default async function MoneyMovementsPage(props: Props) {
    const trpc = await createCaller()
    const searchParams = await searchParamsCache.parse(props.searchParams)
    const current = currentMonthKey()
    const month = searchParams.money_month ?? current

    const [movements, months, categories, checking] = await Promise.all([
        trpc.money.getMovements({ month }),
        trpc.money.getMovementMonths(),
        trpc.money.getCategories(),
        trpc.bank.get({ purpose: BankPurpose.Checking }),
    ])

    return (
        <main className="mb-24 flex min-w-0 flex-col gap-4" id="main">
            <CheckingAccountState summary={checking} />
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <MovementsFilters categories={categories} />
                <MonthPicker months={buildMonthOptions(months, month, current)} value={month} />
            </div>
            <MovementsList
                movements={movements}
                categories={categories}
                hidePrices={searchParams.hide_prices}
            />
        </main>
    )
}
