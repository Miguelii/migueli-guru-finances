import { redirect } from 'next/navigation'
import { MONEY_EMERGENCY_FUND_ROUTE_PATH } from '@/lib/constants'
import { toRedirectHref } from '@/lib/money/redirect-href'

type Props = PageProps<'/portfolio/emergency-fund'>

// The page moved to a tab of the Money page
export default async function EmergencyFundRedirectPage(props: Props) {
    redirect(toRedirectHref(MONEY_EMERGENCY_FUND_ROUTE_PATH, await props.searchParams))
}
