import { trpcClient } from '@/lib/trpc'
import { buildYearReviews, getYearEndPriceRequests } from '@/lib/portfolio/year-review'
import type { CambioRates, TickerData, Transaction } from '@/types/Transaction'

type Options = {
    transactions: Transaction[]
    tickerData: TickerData[]
    rates: CambioRates
    // Current day, `YYYY-MM-DD`
    today: string
}

// Asks for the year-end prices from the browser, so the page never waits for them. A year-end
// close does not change: once they all arrived they stay in memory until the page is reloaded
export function useYearReviews({ transactions, tickerData, rates, today }: Options) {
    const requests = getYearEndPriceRequests(transactions, tickerData, today)
    const { data, isFetching, refetch } = trpcClient.assets.getYearEndPrices.useQuery(
        { requests },
        {
            enabled: requests.length > 0,
            // With a price missing, the next visit asks again
            staleTime: (query) =>
                query.state.data?.length === requests.length ? Number.POSITIVE_INFINITY : 0,
            gcTime: Number.POSITIVE_INFINITY,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
        }
    )
    const prices = data ?? []

    return {
        reviews: buildYearReviews(transactions, tickerData, rates, prices, today),
        isLoadingPrices: isFetching,
        hasMissingPrices: !isFetching && prices.length < requests.length,
        retryPrices: () => void refetch(),
    }
}
