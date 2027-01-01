import type { Effect } from 'effect'
import type { PriceTicker } from '@/_bff/modules/assets/assets.dto'
import { getCoinbasePriceHistory } from '@/_bff/modules/assets/providers/coinbase.provider'
import { getFinancePriceHistory } from '@/_bff/modules/assets/providers/yahoo.provider'
import type { TickerData } from '@/types/Transaction'

/** Daily closes fetcher of each price service (both days inclusive, `YYYY-MM-DD`) */
export const PRICE_HISTORY_FETCHERS: Record<
    TickerData['service'],
    (tick: PriceTicker, from: string, to: string) => Effect.Effect<Map<string, number>, Error>
> = {
    coinbase: getCoinbasePriceHistory,
    yahoo: getFinancePriceHistory,
}
