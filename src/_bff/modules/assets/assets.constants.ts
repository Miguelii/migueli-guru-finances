import { Schedule } from 'effect'

export const GET_ASSETS_CACHE_KEY = 'getAssets'

export const GET_DATA_REVALIDATE_TIME = 14400 // 4h

// Coinbase Exchange public market data (daily candles for the snapshots history)
export const COINBASE_EXCHANGE_API_URL = 'https://api.exchange.coinbase.com'

export const COINBASE_API_URL = 'https://api.coinbase.com/v2'

export const COINBASE_DAILY_GRANULARITY = 86400 // seconds

export const COINBASE_MAX_CANDLES_PER_REQUEST = 300 // API maximum

export const GET_YEAR_END_PRICE_CACHE_KEY = 'getYearEndPrice'

// A year-end close never changes: the daily refresh only runs in the background
export const GET_YEAR_END_PRICE_REVALIDATE_TIME = 86400 // 24h

// Days before 31 December searched for a close (weekends and holidays have none)
export const YEAR_END_PRICE_LOOKBACK_DAYS = 10

// Requests at a time to each price service
export const YEAR_END_PRICE_CONCURRENCY = 4

// Read on the request path, so short limits like the news: ~500ms, max 1 retry
export const YEAR_END_PRICE_TIMEOUT = '5 seconds'

// Longest the page waits for all the prices together: the ones still missing are estimated
export const YEAR_END_PRICES_DEADLINE_MS = 8000

export const YEAR_END_PRICE_RETRY_POLICY = Schedule.max([
    Schedule.exponential('500 millis').pipe(Schedule.jittered),
    Schedule.recurs(1),
])
