import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { YearReview } from '@/modules/year-review/year-review'
import { TrpcContextProvider } from '@/providers/trpc-provider'
import { Currency } from '@/types/core/Currency'
import { Ticker } from '@/types/core/Ticker'
import { TickerService } from '@/types/core/TickerService'
import { TickerType } from '@/types/core/TickerType'
import { TransactionType, type TickerData, type Transaction } from '@/types/Transaction'
import type { YearEndPrice } from '@/types/YearReview'

const tickerData: TickerData[] = [
    {
        ticker: Ticker.BTC,
        curr_price: 150,
        last_updated_at: '2027-01-01 10:00:00',
        service: TickerService.Coinbase,
        currency: Currency.EUR,
        symbol: '€',
        type: TickerType.Crypto,
    },
]

const transactions: Transaction[] = [
    {
        id: 'tx-1',
        ticker_id: Ticker.BTC,
        type: TransactionType.Buy,
        buy_date: '2026-03-01 10:00:00',
        quantity: 1,
        value: 100,
        fee: 0,
    },
]

const PRICES: YearEndPrice[] = [{ ticker: Ticker.BTC, year: 2026, price: 140 }]

const fetchMock = vi.fn()
let container: HTMLElement
let root: Root

const respondWith = (prices: YearEndPrice[]) =>
    fetchMock.mockImplementation(async () => Response.json([{ result: { data: prices } }]))

// `isOpen: false` is the user on another page: the provider lives in the root layout and stays
const renderPage = (isOpen = true) => (
    <NuqsTestingAdapter>
        <TrpcContextProvider>
            {isOpen && (
                <YearReview
                    transactions={transactions}
                    tickerData={tickerData}
                    rates={{ usdToEur: 0.9, usdcToEur: 0.9 }}
                    today="2027-01-01"
                    hidePrices={false}
                />
            )}
        </TrpcContextProvider>
    </NuqsTestingAdapter>
)

const render = (isOpen = true) => act(async () => root.render(renderPage(isOpen)))

const waitForText = (text: string) =>
    vi.waitFor(async () => {
        await act(async () => {})
        expect(container.textContent).toContain(text)
    })

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    )
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
})

afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
    fetchMock.mockReset()
})

describe('YearReview', () => {
    it('comes from the server already in the loading state, without asking for prices', () => {
        const html = renderToString(renderPage())

        expect(html).toContain('Loading result')
        expect(html).not.toContain('Estimated')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('shows what needs no year-end price at once, and the rest as loading', async () => {
        fetchMock.mockReturnValue(new Promise(() => {}))
        await render()

        expect(container.textContent).toContain('100,00')
        expect(container.textContent).toContain('Loading result')
        expect(container.textContent).not.toContain('Estimated')
        expect(container.textContent).not.toContain('estimated')
    })

    it('shows the results once the prices arrive', async () => {
        respondWith(PRICES)
        await render()
        await waitForText('+40,00')

        expect(container.textContent).toContain('+40.00%')
        expect(container.textContent).not.toContain('Loading result')
        expect(container.textContent).not.toContain('Estimated')
        expect(container.textContent).not.toContain('Try again')
    })

    it('does not ask again when the user comes back to the page', async () => {
        respondWith(PRICES)
        await render()
        await waitForText('+40,00')
        await render(false)
        await render()

        expect(container.textContent).toContain('+40,00')
        expect(container.textContent).not.toContain('Loading result')
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('offers to try again when a price is missing', async () => {
        respondWith([])
        await render()
        await waitForText('Try again')
        expect(container.textContent).toContain('Estimated')

        respondWith(PRICES)
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent === 'Try again'
        )
        await act(async () => button?.click())
        await waitForText('+40,00')

        expect(container.textContent).not.toContain('Try again')
        expect(container.textContent).not.toContain('Estimated')
    })

    it('asks again on the next visit when a price was missing', async () => {
        respondWith([])
        await render()
        await waitForText('Try again')
        await render(false)
        respondWith(PRICES)
        await render()
        await waitForText('+40,00')

        expect(fetchMock).toHaveBeenCalledTimes(2)
    })
})
