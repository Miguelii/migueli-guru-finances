import { redirect } from 'next/navigation'
import { MONEY_EXPENSES_ROUTE_PATH } from '@/lib/constants'
import { toRedirectHref } from '@/lib/money/redirect-href'

type Props = PageProps<'/portfolio/expenses'>

// The page moved to a tab of the Money page
export default async function ExpensesRedirectPage(props: Props) {
    redirect(toRedirectHref(MONEY_EXPENSES_ROUTE_PATH, await props.searchParams))
}
