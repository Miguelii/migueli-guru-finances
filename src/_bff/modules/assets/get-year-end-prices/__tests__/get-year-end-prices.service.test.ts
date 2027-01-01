import { Effect } from 'effect'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Currency } from '@/types/core/Currency'
import { Ticker } from '@/types/core/Ticker'
import { TickerService } from '@/types/core/TickerService'
import { TickerType } from '@/types/core/TickerType'
import type { TickerData } from '@/types/Transaction'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => {
    // Outcome of every function that ran inside the cache: a rejected one is never stored
    const cached: Promise<PromiseSettledResult<number>[]>[] = []

    // Prices already in the cache, by key
    const stored = new Map<string, number>()

    return {
        getAssets: vi.fn(),
        coinbase: vi.fn(),
        yahoo: vi.fn(),
        logger: vi.fn(),
        cached,
        stored,
    }
})

vi.mock('next/cache', () => ({
    unstable_cache: (fn: () => Promise<number>, keys: string[]) => () => {
        const hit = mocks.stored.get(keys.join(':'))
        if (hit !== undefined) return Promise.resolve(hit)

        const result = fn()
        mocks.cached.push(Promise.allSettled([result]))
        return result
    },
}))

vi.mock('@/_bff/common/logger/logger', () => ({ Logger: mocks.logger }))

vi.mock('@/_bff/modules/assets/get-assets/get-assets.service', () => ({
    getAssets: mocks.getAssets,
}))

vi.mock('@/_bff/modules/assets/providers/coinbase.provider', () => ({
    getCoinbasePriceHistory: mocks.coinbase,
}))

vi.mock('@/_bff/modules/assets/providers/yahoo.provider', () => ({
    getFinancePriceHistory: mocks.yahoo,
}))

const { getYearEndPrices } =
    await import('@/_bff/modules/assets/get-year-end-prices/get-year-end-prices.service')

const asset = (ticker: Ticker, service: TickerService, currency = Currency.EUR): TickerData => ({
    ticker,
    curr_price: 1,
    last_updated_at: '2027-01-01 10:00:00',
    service,
    currency,
    symbol: '€',
    type: TickerType.Crypto,
})

const run = (requests: { ticker: string; year: number }[]) =>
    Effect.runPromise(getYearEndPrices({ requests }))

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T12:00:00Z') })
    mocks.cached.length = 0
    mocks.stored.clear()
    mocks.getAssets.mockReturnValue(
        Effect.succeed([
            asset(Ticker.BTC, TickerService.Coinbase),
            asset(Ticker.SOL, TickerService.Coinbase, Currency.USDC),
            asset(Ticker.VUAA, TickerService.Yahoo),
        ])
    )
    mocks.coinbase.mockReturnValue(Effect.succeed(new Map([['2026-12-31', 70000]])))
    mocks.yahoo.mockReturnValue(Effect.succeed(new Map([['2026-12-30', 110]])))
})

afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
})

describe('getYearEndPrices', () => {
    it('returns the last close before the year end', async () => {
        const prices = await run([{ ticker: Ticker.VUAA, year: 2026 }])

        expect(prices).toEqual([{ ticker: Ticker.VUAA, year: 2026, price: 110 }])
        expect(mocks.yahoo).toHaveBeenCalledWith(
            expect.objectContaining({ ticker: Ticker.VUAA }),
            '2026-12-21',
            '2026-12-31'
        )
    })

    it('uses the USD pair for a product priced in USDC', async () => {
        await run([{ ticker: Ticker.SOL, year: 2026 }])

        expect(mocks.coinbase).toHaveBeenCalledWith(
            { ticker: Ticker.SOL, currency: Currency.USD },
            '2026-12-21',
            '2026-12-31'
        )
    })

    it('keeps the other prices when a source fails', async () => {
        mocks.coinbase.mockReturnValue(Effect.fail(new Error('down')))

        const prices = await run([
            { ticker: Ticker.BTC, year: 2026 },
            { ticker: Ticker.VUAA, year: 2026 },
        ])

        expect(prices).toEqual([{ ticker: Ticker.VUAA, year: 2026, price: 110 }])
        expect(mocks.logger).toHaveBeenCalledTimes(1)
        expect(mocks.logger).toHaveBeenCalledWith(
            expect.objectContaining({
                level: 'warn',
                metadata: { ticker: Ticker.BTC, year: 2026 },
            })
        )
    })

    it('stops waiting for a source that never answers and keeps the other prices', async () => {
        vi.useFakeTimers({ now: new Date('2027-01-01T12:00:00Z') })
        mocks.yahoo.mockReturnValue(Effect.never)
        mocks.stored.set('getYearEndPrice:VUAA.DE:EUR:yahoo:2014', 42)
        const onDone = vi.fn()

        // The ones that hang come first: they must not hold back the other source or the cache
        void run([
            ...Array.from({ length: 12 }, (_, index) => ({
                ticker: Ticker.VUAA,
                year: 2015 + index,
            })),
            { ticker: Ticker.VUAA, year: 2014 },
            { ticker: Ticker.BTC, year: 2026 },
        ]).then(onDone)
        await vi.advanceTimersByTimeAsync(8000)

        expect(onDone).toHaveBeenCalledWith([
            { ticker: Ticker.VUAA, year: 2014, price: 42 },
            { ticker: Ticker.BTC, year: 2026, price: 70000 },
        ])

        // Nothing is left asking in the background
        const calls = mocks.yahoo.mock.calls.length
        await vi.advanceTimersByTimeAsync(60_000)
        expect(mocks.yahoo.mock.calls.length).toBeLessThanOrEqual(calls + 4)
    })

    it('fails inside the cache function when there is no close', async () => {
        mocks.yahoo.mockReturnValue(Effect.succeed(new Map()))

        expect(await run([{ ticker: Ticker.VUAA, year: 2026 }])).toEqual([])
        expect(mocks.cached).toHaveLength(1)
        expect((await mocks.cached[0]!)[0]!.status).toBe('rejected')
    })

    it('ignores a year that is not closed', async () => {
        expect(await run([{ ticker: Ticker.VUAA, year: 2027 }])).toEqual([])
        expect(mocks.yahoo).not.toHaveBeenCalled()
    })

    it('ignores an unknown ticker', async () => {
        expect(await run([{ ticker: 'NOPE', year: 2026 }])).toEqual([])
        expect(mocks.yahoo).not.toHaveBeenCalled()
        expect(mocks.coinbase).not.toHaveBeenCalled()
    })

    it('does nothing without requests', async () => {
        expect(await run([])).toEqual([])
        expect(mocks.getAssets).not.toHaveBeenCalled()
    })
})
