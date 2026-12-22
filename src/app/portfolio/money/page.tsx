import { redirect } from 'next/navigation'
import { MONEY_OVERVIEW_ROUTE_PATH } from '@/lib/constants'
import { toRedirectHref } from '@/lib/money/redirect-href'

type Props = PageProps<'/portfolio/money'>

export default async function MoneyPage(props: Props) {
    redirect(toRedirectHref(MONEY_OVERVIEW_ROUTE_PATH, await props.searchParams))
}
