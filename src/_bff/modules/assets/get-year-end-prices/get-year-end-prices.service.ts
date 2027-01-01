import { Clock, Effect, Semaphore } from 'effect'
import { unstable_cache } from 'next/cache'
import { Logger } from '@/_bff/common/logger/logger'
import {
    GET_YEAR_END_PRICE_CACHE_KEY,
    GET_YEAR_END_PRICE_REVALIDATE_TIME,
    YEAR_END_PRICE_CONCURRENCY,
    YEAR_END_PRICE_LOOKBACK_DAYS,
    YEAR_END_PRICE_RETRY_POLICY,
    YEAR_END_PRICE_TIMEOUT,
    YEAR_END_PRICES_DEADLINE_MS,
} from '@/_bff/modules/assets/assets.constants'
import type { PriceTicker, YearEndPricesProps } from '@/_bff/modules/assets/assets.dto'
import { YearEndPriceUnavailableError } from '@/_bff/modules/assets/assets.errors'
import { getAssets } from '@/_bff/modules/assets/get-assets/get-assets.service'
import { getLastClose } from '@/_bff/modules/assets/helpers/last-close.helper'
import { PRICE_HISTORY_FETCHERS } from '@/_bff/modules/assets/providers/price-history.provider'
import { SNAPSHOT_TIME_ZONE } from '@/lib/constants/portfolio-snapshots'
import { addDaysToDateKey, toDateKey } from '@/lib/portfolio/portfolio-snapshots'
import { Currency } from '@/types/core/Currency'
import type { TickerData } from '@/types/Transaction'
import type { YearEndPrice } from '@/types/YearReview'

/** Limits shared by every request of one read */
type ReadLimits = {
    /** Epoch milliseconds after which no new request starts */
    deadline: number
    /** One per price service, so a source that hangs does not hold back the other */
    slots: Record<TickerData['service'], Semaphore.Semaphore>
}

const fetchYearEndPrice = Effect.fn('fetchYearEndPrice')(function* (
    asset: TickerData,
    year: number
) {
    const to = `${year}-12-31`
    // Coinbase has no history for most USDC pairs: the USD one tracks it one to one
    const tick: PriceTicker = {
        ticker: asset.ticker,
        currency: asset.currency === Currency.USDC ? Currency.USD : asset.currency,
    }

    const closes = yield* PRICE_HISTORY_FETCHERS[asset.service](
        tick,
        addDaysToDateKey(to, -YEAR_END_PRICE_LOOKBACK_DAYS),
        to
    ).pipe(Effect.timeout(YEAR_END_PRICE_TIMEOUT), Effect.retry(YEAR_END_PRICE_RETRY_POLICY))

    const price = getLastClose(closes, to)

    if (price === null) {
        return yield* new YearEndPriceUnavailableError({
            cause: `no close in the ${YEAR_END_PRICE_LOOKBACK_DAYS} days before ${to}`,
        })
    }

    return price
})

// Waits for a free slot of the price service. Only real requests get here, so the prices
// already in the cache never queue behind them
const fetchYearEndPriceInTurn = (
    asset: TickerData,
    year: number,
    { deadline, slots }: ReadLimits
) =>
    Effect.gen(function* () {
        if ((yield* Clock.currentTimeMillis) >= deadline) {
            return yield* new YearEndPriceUnavailableError({ cause: 'out of time' })
        }

        return yield* fetchYearEndPrice(asset, year)
    }).pipe(slots[asset.service].withPermit)

// A failure rejects out of the cached function, so an outage or a gap is never stored
const getCachedYearEndPrice = (asset: TickerData, year: number, limits: ReadLimits) =>
    unstable_cache(
        (): Promise<number> => Effect.runPromise(fetchYearEndPriceInTurn(asset, year, limits)),
        [GET_YEAR_END_PRICE_CACHE_KEY, asset.ticker, asset.currency, asset.service, String(year)],
        { revalidate: GET_YEAR_END_PRICE_REVALIDATE_TIME, tags: [GET_YEAR_END_PRICE_CACHE_KEY] }
    )

// A price source never fails the read: a missing price is logged and left out
export const getYearEndPrices = Effect.fn('getYearEndPrices')(function* ({
    requests,
}: YearEndPricesProps) {
    if (requests.length === 0) return []

    const assets = yield* getAssets()
    const assetMap = new Map<string, TickerData>(assets.map((asset) => [asset.ticker, asset]))
    const currentYear = Number(toDateKey(new Date(), SNAPSHOT_TIME_ZONE).slice(0, 4))
    const closed = requests.flatMap(({ ticker, year }) => {
        const asset = assetMap.get(ticker)
        return asset && year < currentYear ? [{ asset, year }] : []
    })

    const limits: ReadLimits = {
        deadline: (yield* Clock.currentTimeMillis) + YEAR_END_PRICES_DEADLINE_MS,
        slots: {
            coinbase: yield* Semaphore.make(YEAR_END_PRICE_CONCURRENCY),
            yahoo: yield* Semaphore.make(YEAR_END_PRICE_CONCURRENCY),
        },
    }

    const prices = yield* Effect.forEach(
        closed,
        ({ asset, year }) =>
            Effect.tryPromise({
                try: () => getCachedYearEndPrice(asset, year, limits)(),
                catch: (cause) => new YearEndPriceUnavailableError({ cause }),
            }).pipe(
                // They all start together, so this is the longest the whole read can take
                Effect.timeout(YEAR_END_PRICES_DEADLINE_MS),
                Effect.map((price): YearEndPrice[] => [{ ticker: asset.ticker, year, price }]),
                Effect.catch((error) => {
                    Logger({
                        level: 'warn',
                        prefix: 'getYearEndPrices',
                        message: 'year-end price unavailable',
                        error,
                        metadata: { ticker: asset.ticker, year },
                    })
                    return Effect.succeed<YearEndPrice[]>([])
                })
            ),
        { concurrency: 'unbounded' }
    )

    return prices.flat()
})
