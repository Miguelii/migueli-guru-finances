# SpotifyIshWrapp (year review page) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A dashboard page that shows one year of investments at a time (invested, gains, losses, result per product), from 2025 to the current year.

**Architecture:** A pure function builds the review of every year from the full transaction history and the year-end prices. A new assets read fetches those prices from Coinbase and Yahoo and caches them. The page computes everything on the server and the client switches years from props.

**Tech Stack:** Next.js 16, React 19, tRPC, Effect v4, nuqs, Recharts, Tailwind, Vitest.

**Spec:** `superpowers/specs/2027-01-01-year-review-design.md`. Visual reference: `.superpowers/brainstorm/33153-1798827712/content/year-page.html` (layout only, the numbers are made up).

## Global Constraints

- Follow `CLAUDE.md`. Most relevant here: pnpm only, `@/` imports, named `type Props`, `cn()` with object syntax, theme tokens, helpers and constants in sibling files, base-ui and never radix-ui.
- Everything inside `.ts` / `.tsx` is in English. Never use em-dashes, anywhere.
- Do not start a dev server.
- No database changes. No slides, story, animations or loud colors.
- Sidebar entry and page title: `SpotifyIshWrapp`. Route: `/portfolio/year-review`. URL parameter: `wrapp_year`.
- First year: 2025. All amounts in EUR.
- Transactions are never filtered by year before FIFO.
- A price source must never make the page fail.
- While working run only the affected tests. The pre-commit hook runs format, lint, types, all tests and knip, so every commit must leave no unused export.
- Work on a new branch `feat/year-review` created from `main`. Never push.

## Review Focus

1. A product removed from the Watchlist that still has transactions: it is listed, valued at its last trade price and marked estimated. (Task 1)
2. A buy or sale on 31 December at 23:30: it counts in that year in every figure. (Task 1)
3. Both price sources down: the page opens with estimates and the failure is not cached. (Tasks 1 and 2)
4. A `wrapp_year` in the URL that does not exist (2019, 2040): the default year opens. (Task 4)
5. An account with no transactions: no price request, the current year opens with zeros and empty states. (Tasks 1 and 4)

## File Structure

| File                                                          | Responsibility                                                       |
| ------------------------------------------------------------- | -------------------------------------------------------------------- |
| `src/types/YearReview.ts`                                     | Types shared by server and client                                    |
| `src/lib/portfolio/year-review.ts`                            | Pure calculations                                                    |
| `src/lib/constants/transactions.ts`                           | Gains `FIRST_YEAR` and `MONTH_LABELS` (now used by two modules)      |
| `src/_bff/modules/assets/providers/price-history.provider.ts` | History fetcher per price service, shared with the snapshots rebuild |
| `src/_bff/modules/assets/helpers/last-close.helper.ts`        | Last close on or before a day                                        |
| `src/_bff/modules/assets/get-year-end-prices/`                | Controller and service                                               |
| `src/modules/monthly-purchases/monthly-purchases-chart.tsx`   | The stacked chart, used by two pages                                 |
| `src/modules/year-review/`                                    | Page components, helpers, constants                                  |
| `src/app/portfolio/year-review/`                              | `page.tsx` and `loading.tsx`                                         |

---

### Task 1: Year review calculations

**Files:**

- Create: `src/types/YearReview.ts`, `src/lib/portfolio/year-review.ts`
- Modify: `src/lib/constants/transactions.ts`, `src/modules/monthly-purchases/monthly-purchases-card.constants.ts` and its importers (move `FIRST_YEAR` and `MONTH_LABELS`, delete the old file if it ends up empty), `src/lib/portfolio/portfolio-snapshots.ts` (export `getTransactionUnitPrice`)
- Test: `src/lib/portfolio/__tests__/year-review.test.ts`

**Interfaces:**

- Consumes: `processTransactions`, `txToEurRate`, `QUANTITY_EPSILON` (`fifo.ts`), `buildFifoLedger` (`fifo-ledger.ts`), `aggregateMonthlyPurchasesEur`, `summarizeTransactions` (`transactions-summary.ts`), `getCambioRates`, `toEur` (`@/lib/utils`).
- Produces, in `src/types/YearReview.ts`:

```ts
export type YearEndPriceRequest = { ticker: Ticker; year: number }
export type YearEndPrice = YearEndPriceRequest & { price: number }

export type YearReviewProduct = {
    ticker: Ticker
    investedEur: number
    /** Share of the year's purchases, in percent */
    share: number
    realizedEur: number
    unrealizedChangeEur: number
    resultEur: number
    /** A fallback price or FX rate was used at one of the two cuts */
    isEstimated: boolean
}

export type YearReviewSale = {
    id: string
    ticker: Ticker
    soldAt: Transaction['buy_date']
    /** Value minus the sale fee, so `proceedsEur - costEur === resultEur` */
    proceedsEur: number
    costEur: number
    resultEur: number
}

export type YearReview = {
    year: number
    isCurrent: boolean
    transactionsCount: number
    buysCount: number
    rewardsCount: number
    feesEur: number
    investedEur: number
    /** Against the previous year, `null` when not comparable */
    investedChangePct: number | null
    monthlyAverageEur: number
    resultEur: number
    realizedEur: number
    unrealizedChangeEur: number
    gainsEur: number
    gainsCount: number
    /** Zero or negative */
    lossesEur: number
    lossesCount: number
    isEstimated: boolean
    products: YearReviewProduct[]
    sales: YearReviewSale[]
    purchases: MonthlyPurchasesEur
}
```

- Produces, in `src/lib/portfolio/year-review.ts` (`today` is a `YYYY-MM-DD` Lisbon day key):

```ts
export function getYearEndPriceRequests(
    transactions: Transaction[],
    tickerData: TickerData[],
    today: string
): YearEndPriceRequest[]

/** Every year from FIRST_YEAR to the year of `today`, newest first */
export function buildYearReviews(
    transactions: Transaction[],
    tickerData: TickerData[],
    rates: CambioRates,
    yearEndPrices: YearEndPrice[],
    today: string
): YearReview[]
```

- [ ] **Step 1: Create the branch**

```bash
git switch main && git switch -c feat/year-review
```

The spec and this plan are untracked and come along.

- [ ] **Step 2: Write the failing tests**

Build transactions with `makeTd` / `makeTx` helpers like the ones in `portfolio-snapshots.test.ts` (EUR by default). `review(year)` picks one year from the result. Compare amounts with `toBeCloseTo`. "Price 2025: 100" means `{ ticker, year: 2025, price: 100 }` in `yearEndPrices`.

| Test name                                         | Setup                                                                                                                | Assertions                                                                                                                                                                        |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `does not count money put in as result`           | VUAA: buy 2025-06-01 qty 10 value 800, buy 2026-03-01 qty 9 value 500. Prices 2025: 100, 2026: 100. Today 2027-01-01 | 2026: invested 500, realized 0, unrealizedChange 400, result 400. 2025: result 200                                                                                                |
| `splits the result of a partial sale`             | BTC: buy 2025-02-01 qty 2 value 200, sell 2026-05-01 qty 1 value 180 fee 5. Prices 2025: 120, 2026: 150              | 2026: realized 75, unrealizedChange 10, result 85, fees 5, gains 75, gainsCount 1, lossesEur 0. Its only sale: proceeds 175, cost 100, result 75                                  |
| `reports a losing sale and a closed position`     | ETH: buy 2026-01-10 qty 1 value 100, sell 2026-02-10 qty 1 value 60                                                  | losses -40, lossesCount 1, gains 0, product result -40, isEstimated false with no prices given                                                                                    |
| `counts a staking reward as result`               | SOL: reward 2026-04-01 qty 1. Price 2026: 20                                                                         | product invested 0, result 20; rewardsCount 1, buysCount 0                                                                                                                        |
| `values a USD asset at the year-end rate`         | VUAA in USD: buy 2026-02-01 qty 1 value 100 exchange_rate 0.8. Prices 2026: VUAA 150, EUR=X 0.9                      | unrealizedChange 55, isEstimated false                                                                                                                                            |
| `lists a product held but not bought`             | VUAA bought only in 2025, prices 2025: 100, 2026: 110, qty 10                                                        | 2026 product: invested 0, share 0, result 100                                                                                                                                     |
| `agrees across products, sales and totals`        | All the tickers above together                                                                                       | For each year: sum of product results = resultEur; sum of sale results = realizedEur = gains + losses; realized + unrealizedChange = result; product invested sums to investedEur |
| `adds up to the dashboard totals`                 | Same data, no transactions before 2025                                                                               | The sum of `resultEur` over every year equals `totalRealized + unrealizedGl` of `computePortfolioTotals(aggregateHoldings(...))`, with and without year-end prices                |
| `orders products by invested and sales by result` | Two products, three sales                                                                                            | products by investedEur descending, sales by resultEur descending                                                                                                                 |
| `falls back to the last trade price`              | VUAA buy 2026-03-01 qty 10 value 800 and buy 2027-01-01 qty 1 value 999, no prices, today 2027-01-02                 | 2026: unrealizedChange 0 (price 80, never 999), product and year isEstimated true                                                                                                 |
| `falls back to the current FX rate`               | USD asset with its price but no EUR=X or USDC-EUR price, current rate 0.95                                           | value uses 0.95, isEstimated true                                                                                                                                                 |
| `keeps a product with no ticker row`              | BTC transactions, `tickerData` without BTC                                                                           | listed, valued at last trade price, isEstimated true                                                                                                                              |
| `counts 31 December 23:30 in its own year`        | Buy `2026-12-31 23:30:00` value 50, and a sale at the same time                                                      | invested, buysCount, purchases month 11 and sales all in 2026, nothing in 2027                                                                                                    |
| `treats the current year as partial`              | Buys 2026 value 1200; 2027 value 300, `curr_price` set. Today 2027-03-15                                             | 2027: isCurrent true, monthlyAverage 100, investedChangePct null, uses `curr_price`. 2026: isCurrent false, monthlyAverage 100                                                    |
| `compares with the previous year`                 | Invested 200 in 2025, 300 in 2026. Today 2027-01-01                                                                  | 2026: investedChangePct 50. 2025: null                                                                                                                                            |
| `returns empty years without transactions`        | No transactions, today 2027-01-01                                                                                    | years `[2027, 2026, 2025]`, all zeros, empty products and sales                                                                                                                   |

For `getYearEndPriceRequests`:

| Test name                                              | Setup                                                                      | Assertions                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------- |
| `asks only for products held at a closed year end`     | BTC bought 2025 and fully sold 2026-02, VUAA bought 2026. Today 2027-01-01 | exactly `[{ BTC, 2025 }, { VUAA, 2026 }]`     |
| `includes the year end before the first year`          | BTC bought 2024-05, still held                                             | includes `{ BTC, 2024 }`                      |
| `adds the FX rows only when a non EUR product is held` | USD product held at end of 2026, both FX rows in `tickerData`              | includes `EUR=X` and `USDC-EUR` for 2026 only |
| `skips products with no ticker row`                    | BTC transactions, `tickerData` empty                                       | `[]`                                          |
| `asks for nothing without transactions`                | none                                                                       | `[]`                                          |

- [ ] **Step 3: Run them and see them fail**

Run: `pnpm test src/lib/portfolio/__tests__/year-review.test.ts`
Expected: FAIL, `year-review` cannot be resolved.

- [ ] **Step 4: Implement**

Rules the tests do not spell out:

- A cut is a day key. Transactions belong to a cut when `buy_date.slice(0, 10) <= cut`, and to a year by `buy_date.slice(0, 4)`.
- State of a product at a cut: run `processTransactions` on its transactions up to the cut with the current `rates`. Value: `quantity * toEur(price, currency, cutRates)`. Quantity at or below `QUANTITY_EPSILON` means value 0 and never estimated.
- `cutRates` for a closed year: `getCambioRates` over that year's FX prices. It already borrows one rate from the other. If the needed rate is still 0, use the current one and mark as estimated.
- Price for the "now" cut: `curr_price`, or the last trade price when there is no ticker row.
- Sale proceeds: `((value ?? transaction_price * quantity) - fee) * txToEurRate(...)`. Sale cost: `costEur` of the full-history FIFO ledger, 0 when absent.
- `investedEur` and `share` come from `aggregateMonthlyPurchasesEur`, so the table, the figure and the chart always agree.
- Tickers of type `Cambio` are left out of products and sales.

- [ ] **Step 5: Run the tests**

Run: the command of Step 3, plus `src/lib/portfolio/__tests__/portfolio-snapshots.test.ts` and `transactions-summary.test.ts`.
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add superpowers src/types/YearReview.ts src/lib src/modules/monthly-purchases
git commit -m "feat(year-review): compute the yearly result per product"
```

---

### Task 2: Year-end prices read

**Files:**

- Create: `src/_bff/modules/assets/providers/price-history.provider.ts`, `src/_bff/modules/assets/helpers/last-close.helper.ts`, `src/_bff/modules/assets/get-year-end-prices/get-year-end-prices.controller.ts`, `src/_bff/modules/assets/get-year-end-prices/get-year-end-prices.service.ts`
- Modify: `assets.dto.ts`, `assets.errors.ts`, `assets.constants.ts`, `assets.router.ts` (same module), `src/_bff/modules/cache/cache.constants.ts`, `src/_bff/modules/snapshots/rebuild-portfolio-snapshots/rebuild-portfolio-snapshots.service.ts` (import the shared fetchers, no behavior change)
- Test: `src/_bff/modules/assets/helpers/__tests__/last-close.helper.test.ts`, `src/_bff/modules/assets/get-year-end-prices/__tests__/get-year-end-prices.service.test.ts`

**Interfaces:**

- Consumes: `YearEndPriceRequest`, `YearEndPrice` (Task 1), `getAssets()` service, `getCoinbasePriceHistory`, `getFinancePriceHistory`, `addDaysToDateKey`.
- Produces:

```ts
// providers/price-history.provider.ts: moved from the snapshots rebuild
export const PRICE_HISTORY_FETCHERS: Record<
    TickerData['service'],
    (tick: PriceTicker, from: string, to: string) => Effect.Effect<Map<string, number>, Error>
>

// helpers/last-close.helper.ts
export function getLastClose(closes: Map<string, number>, to: string): number | null

// get-year-end-prices.service.ts: missing prices are left out of the result
export const getYearEndPrices: (
    input: YearEndPricesProps
) => Effect.Effect<YearEndPrice[], CreateSbClientError | SbQueryError>

// assets.dto.ts
export const yearEndPricesSchema // { requests: { ticker, year }[] }, ticker with the same rules as
// deleteAssetSchema, year an integer from 2000 to 2100, at most 500

// route: assets.getYearEndPrices (query, GET_YEAR_END_PRICES_PROTECTED_CONTROLLER)
```

Constants: `GET_YEAR_END_PRICE_CACHE_KEY = 'getYearEndPrice'`, `GET_YEAR_END_PRICE_REVALIDATE_TIME = 86400`, `YEAR_END_PRICE_LOOKBACK_DAYS = 10`, `YEAR_END_PRICE_TIMEOUT = '5 seconds'`, `YEAR_END_PRICE_RETRY_POLICY` (same shape as `NEWS_RETRY_POLICY`: 500 ms, jittered, 1 retry), `YEAR_END_PRICE_CONCURRENCY = 4`. Error: `YearEndPriceUnavailableError`.

- [ ] **Step 1: Write the failing tests**

`getLastClose`:

```ts
const closes = new Map([
    ['2026-12-30', 10],
    ['2026-12-29', 9],
    ['2027-01-01', 99],
])
expect(getLastClose(closes, '2026-12-31')).toBe(10)
expect(getLastClose(new Map(), '2026-12-31')).toBeNull()
```

Service, mocking `server-only`, `next/cache` (`unstable_cache: (fn) => fn`, as a spy), `getAssets`, `Logger` and both providers, with the system time fixed at 2027-01-01:

| Test name                                                | Assertions                                                                                                                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `returns the last close before the year end`             | VUAA 2026 with a last close on 2026-12-30 returns `[{ ticker, year: 2026, price }]`. Yahoo was called with `2026-12-21` and `2026-12-31` |
| `uses the USD pair for a product priced in USDC`         | Coinbase was called with `{ ticker: 'SOL', currency: 'USD' }` for a SOL row in USDC                                                      |
| `keeps the other prices when a source fails`             | BTC fails on both attempts, VUAA works: only VUAA returned, one warn log with the BTC ticker                                             |
| `fails inside the cache function when there is no close` | The function given to `unstable_cache` rejects for an empty history, so nothing is stored. The service still returns `[]`                |
| `ignores a year that is not closed`                      | Request for 2027: no provider call, `[]`                                                                                                 |
| `ignores an unknown ticker`                              | Ticker not in `getAssets`: no provider call, `[]`                                                                                        |
| `does nothing without requests`                          | `getAssets` not called, `[]`                                                                                                             |

Use `vi.useFakeTimers({ toFake: ['Date'] })` so the retry delay still runs.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test src/_bff/modules/assets`
Expected: FAIL, the new files do not exist.

- [ ] **Step 3: Implement**

- Follow `get-portfolio-news.service.ts` for the shape: an inner `Effect.fn` with timeout and retry, run by `Effect.runPromise` inside `unstable_cache`, wrapped in `Effect.tryPromise` and recovered with a `warn` log.
- Cache key parts: `[GET_YEAR_END_PRICE_CACHE_KEY, ticker, currency, service, String(year)]`. Return the number, never a `Map` (the cache stores JSON).
- A year is closed when it is before the current year in `SNAPSHOT_TIME_ZONE`.
- Controller: same `Match` as `get-assets.controller.ts`.
- Add the key to `CACHE_KEYS` with the description `Closing price of each asset on 31 December (Coinbase, Yahoo Finance)`.

- [ ] **Step 4: Run the tests**

Run: `pnpm test src/_bff/modules/assets src/_bff/modules/snapshots`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/_bff
git commit -m "feat(assets): read and cache year-end prices"
```

---

### Task 3: Shared monthly purchases chart

**Files:**

- Create: `src/modules/monthly-purchases/monthly-purchases-chart.tsx`
- Modify: `src/modules/monthly-purchases/monthly-purchases-card.tsx`

**Interfaces:**

- Produces:

```tsx
type Props = {
    purchases: MonthlyPurchasesEur
    tickerMap: Map<Ticker, TickerData>
    year: number
    hidePrices: boolean
}
export function MonthlyPurchasesChart(props: Props): React.JSX.Element
```

- [ ] **Step 1: Move the `<figure>` block** (caption, container, bars, tooltip) from the card into the new component. It builds its own series, config and data with the existing helpers. The card keeps its figures, list, year select and empty state, and renders the chart in the same place with the same classes.

- [ ] **Step 2: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: no errors. `git diff` shows the JSX moved and not changed.

- [ ] **Step 3: Commit**

```bash
git add src/modules/monthly-purchases
git commit -m "refactor(monthly-purchases): extract the chart to its own component"
```

---

### Task 4: The page with year picker, figures and products

**Files:**

- Create: `src/app/portfolio/year-review/page.tsx`, `src/app/portfolio/year-review/loading.tsx`
- Create in `src/modules/year-review/`: `year-review.tsx`, `year-review.helpers.ts`, `year-review.constants.ts`, `year-picker.tsx`, `year-review-kpis.tsx`, `year-products-card.tsx`
- Modify: `src/lib/constants/index.ts` (`YEAR_REVIEW_ROUTE_PATH`), `src/lib/core/searchParams.ts` (`wrapp_year`, `wrappYearParser = parseAsInteger`), `src/components/app-sidebar/app-sidebar.constants.ts`
- Test: `src/modules/year-review/__tests__/year-review.helpers.test.ts`, `src/components/app-header/__tests__/page-heading.helpers.test.ts`

**Interfaces:**

- Consumes: `buildYearReviews`, `getYearEndPriceRequests` (Task 1), `trpc.assets.getYearEndPrices` (Task 2).
- Produces:

```ts
// year-review.helpers.ts
export function resolveReview(reviews: YearReview[], requestedYear: number | null): YearReview
export function getInvestedHint(review: YearReview): string
export function getResultHint(review: YearReview): string
export function getSalesHint(count: number, kind: 'gain' | 'loss'): string

// year-review.tsx ('use client')
type Props = { reviews: YearReview[]; tickerData: TickerData[]; hidePrices: boolean }
```

- [ ] **Step 1: Write the failing tests**

- `resolveReview`: returns the requested year when it exists. For `null`, 2019 and 2040 returns the newest year with `transactionsCount > 0` (2026 when 2027 is empty). With no transactions at all returns the newest year.
- `getInvestedHint`: `47 buys, 43% more than 2025`, `47 buys, 12% less than 2025`, `1 buy` when `investedChangePct` is null, `3 buys so far` when current. Percentages are rounded to whole numbers, and a rounded 0 reads `47 buys, same as 2025`.
- `getResultHint`: `24 staking rewards, 38,00 € in fees`, `1 staking reward, 0,00 € in fees`, and ` (includes estimated prices)` appended when `isEstimated`. Build the expected amount with `formatCurrency`, because pt-PT uses a non-breaking space.
- `getSalesHint`: `2 sales with a gain`, `1 sale with a loss`, `No sales with a loss`.
- `getPageTitle(YEAR_REVIEW_ROUTE_PATH)` is `SpotifyIshWrapp`.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test src/modules/year-review src/components/app-header`
Expected: FAIL.

- [ ] **Step 3: Implement the helpers, constants, route path, parser and sidebar entry**

Sidebar: `Overview` group, right after Transactions, icon `CalendarRangeIcon`. Run the tests of Step 2. Expected: PASS.

- [ ] **Step 4: Build the page**

- `page.tsx`: title `SpotifyIshWrapp | Migueli Guru Finances`, `type Props = PageProps<'/portfolio/year-review'>`. Loads `getPortfolioData()`, gets the day with `toDateKey(new Date(), SNAPSHOT_TIME_ZONE)`, then the requests, the prices through the caller, and the reviews. Renders `<main className="mb-24 flex min-w-0 flex-col gap-4" id="main">`.
- `year-review.tsx`: reads `wrapp_year` with `shallow: true` and renders the picker, the figures and the products card.
- `year-picker.tsx`: same markup, sizes and behavior as `MonthPicker`, with labels `Previous year`, `Year`, `Next year`. The current year's option reads `2027 so far`.
- `year-review-kpis.tsx`: same card markup as `overview-kpis.tsx`, in this order: `Invested`, `Result of the year`, `Gains from sales`, `Losses from sales`. Result, gains and losses are green above zero, red below and plain at zero.
- `year-products-card.tsx`: title `Products`, description `What you invested the most in, and what each one gave you.` Columns `Product`, `Invested`, `Share`, `Realized`, `Unrealized change`, `Result`, footer `Total <year>`. Product cell: `AssetLogo`, ticker and an outline `Estimated` badge when `isEstimated`. Share: the bar of the monthly purchases list. Empty state: `Nothing held in <year>`.
- Every amount blurs with `hidePrices`. The `Table` component already scrolls inside its card.
- `loading.tsx`: skeletons with the shape of the picker, four figures, a table and two cards.

- [ ] **Step 5: Verify**

Run: `pnpm typecheck && pnpm lint && pnpm test src/modules/year-review src/components`
Expected: no errors, PASS.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(year-review): add the SpotifyIshWrapp page"
```

---

### Task 5: Months, year comparison, sales and docs

**Files:**

- Create in `src/modules/year-review/`: `year-invested-card.tsx`, `year-comparison-card.tsx`, `year-sales-card.tsx`
- Modify: `year-review.tsx`, `year-review.helpers.ts`, `CLAUDE.md`
- Test: `src/modules/year-review/__tests__/year-review.helpers.test.ts`

**Interfaces:**

- Consumes: `MonthlyPurchasesChart` (Task 3), `YearReview` (Task 1).
- Produces: `getMonthsSummary(review: YearReview): string`, `getAllYearsTotals(reviews: YearReview[]): { investedEur: number; resultEur: number }`.

- [ ] **Step 1: Write the failing tests**

- `getMonthsSummary`: `Best month: Mar, 1450,00 €. Average: 701,67 €.` (amounts through `formatCurrency`), and `No purchases in 2025` when nothing was bought.
- `getAllYearsTotals`: 5900 and 8420 invested, -110 and 1930 result, gives 14320 and 1820.

- [ ] **Step 2: Run and see them fail**

Run: `pnpm test src/modules/year-review`
Expected: FAIL.

- [ ] **Step 3: Implement the helpers and the three cards**

- `Invested per month`: description from `getMonthsSummary`, then the chart. Without purchases only the text shows.
- `Year by year`: description `Choose a year to open it.` Columns `Year`, `Invested`, `Result`, footer `All years`. The year is a real `<button>` that sets `wrapp_year`, with `aria-current="true"` and the brand color on the open one.
- `Sales`: description `Every sale of the year, best result first.` Columns `Product`, `Date`, `Sold for`, `Cost`, `Result`. Empty state `No sales in <year>`. "Sold for" shows `proceedsEur`, so each row adds up.
- Layout: months and comparison share a row from `lg` up (`minmax(0,1.55fr) minmax(0,1fr)`), sales at full width below.

- [ ] **Step 4: Run the tests**

Run: `pnpm test src/modules/year-review`
Expected: PASS.

- [ ] **Step 5: Update `CLAUDE.md`**

Add a short "Year review" section (route, name, how the result is computed, year-end prices and estimates, USD pair for USDC), the `wrapp_year` entry under URL state, and note that `FIRST_YEAR` and `MONTH_LABELS` live in `src/lib/constants/transactions.ts`.

- [ ] **Step 6: Full check**

Run: `pnpm check && pnpm knip && pnpm build`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add CLAUDE.md src
git commit -m "feat(year-review): add months, year comparison and sales"
```

- [ ] **Step 8: Hand over for a visual check**

The page needs the user's own session, so ask the user to open `/portfolio/year-review` and compare it with the dashboard: the `All years` result must equal realized plus unrealized on the dashboard, as long as there are no transactions before 2025.
