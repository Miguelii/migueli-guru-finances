# SpotifyIshWrapp (year review page) Design

Status: approved on 2027-01-01. Changed by the user after the first build: the prices are requested from the browser, with a loading state and a client cache, instead of holding the page.

Items marked **(call)** were decided while writing this document, not by the user.

## Intent and why

The year 2026 is over and the user wants one page with the overview of a whole year: how much was invested, in which products the most, the gains, the losses and the result. Years start in 2025.

"SpotifyIshWrapp" is only a funny name for the page (sidebar entry and title). The page itself is a regular dashboard page, like Movements and Overview.

## Goals

- One page per year, with a year picker, from 2025 to the current year.
- Show what was invested, per product and per month.
- Show gains and losses from sales, and the result of each product in that year.
- Compare the years with each other.

## Non-goals

- No salary, spending or bank data. Investments only.
- No database changes.
- No per-product history over time.
- No change to what the Transactions page shows.

## Anti-goals

- Nothing that looks like Spotify Wrapped: no slides, no story, no animations, no loud colors. This was proposed and rejected.
- Money the user put in must never look like profit.

## Approaches

The only real choice was where the 31 December prices come from. They are needed for the result of each product.

1. **Fetch on open and cache (chosen by the user).** Ask Coinbase and Yahoo Finance for the closes and keep them in the cache. No database changes and it works for past years at once. The first open is slower and depends on both sources.
2. **Store them in a new table.** Always fast, but needs a migration and something to fill it every year.
3. **Store a daily value per product.** Would allow per-product charts, but it is the most work and stores data this page does not use.

## The page

Route `/portfolio/year-review` **(call)**. Sidebar entry "SpotifyIshWrapp" in the Overview group, after Transactions **(call)**. The title comes from the sidebar entry, as on every other page. UI copy is in English, like the rest of the app. The layout follows the mockup the user approved:

1. **Year picker**, right aligned: previous, select, next. Same look as the Money month picker.
2. **Four figures**
    - Invested: EUR spent on buys. Hint: change against the previous year and number of buys.
    - Result of the year. Hint: number of staking rewards and total fees.
    - Gains from sales: sum of the sales with a gain, and how many.
    - Losses from sales: sum of the sales with a loss, and how many.
3. **Products** table: product, invested, share of the year's purchases, realized, unrealized change, result (amount and percentage, asked for after the first build), and a total row. Most invested first.
4. **Invested per month**: the stacked chart already used in Transactions, with best month and monthly average.
5. **Year by year**: invested and result of every year plus a total. Choosing a year opens it.
6. **Sales**: every sale of the year with product, date, sold for, cost and result. Best result first.

### Rules

- **Default year (call):** the newest year with transactions. In early January this opens the year that just ended, until the first transaction of the new year.
- **Current year:** labelled "so far". It uses current prices, its monthly average divides by the months elapsed, and it shows no change against the previous year, because a partial year against a full one misleads **(call)**.
- **Products listed:** every product bought, sold or held during the year. One held but not bought shows 0 invested and still has a result. FX rows are left out.
- **Empty states:** "No purchases in <year>" and "No sales in <year>".
- **Hide prices** blurs every amount, as elsewhere.
- **Small screens:** figures in two columns, cards stacked, wide tables scroll inside their card.

## The numbers

All amounts are in EUR and come from the existing FIFO engine, over the full transaction history. Transactions are never filtered by year before FIFO, because that would change which lots a sale consumes.

For each product, with a cut at the end of a year (all transactions up to 31 December):

- `unrealized(cut) = quantity * price * fx - invested cost of the open lots`
- `realized(year) = realized(end cut) - realized(start cut)`
- `unrealized change(year) = unrealized(end cut) - unrealized(start cut)`
- `result(year) = realized(year) + unrealized change(year)`
- `result % = result(year) / (market value at the start cut + bought during the year)`, no percentage when that base is zero

The start cut is 31 December of the previous year. The end cut is 31 December, or now with current prices for the current year.

- A sale's result is its value minus its fee minus its FIFO cost, so the sales of a year add up to its realized total.
- Staking rewards have zero cost, so their value counts as result.
- As in the rest of the app, buy fees are not subtracted from the result. They are part of the fees figure **(call)**.
- Costs and sales use the rate stored on each transaction. The value at a cut uses the FX rate of that day.
- The year of a transaction is the first four characters of `buy_date`, never a `Date` in another time zone.

Example: a product worth 1000 EUR on 31 December 2025 with a cost of 800 (unrealized 200). In 2026 the user buys 500 more and ends the year holding 1900 with a cost of 1300 (unrealized 600). Result of 2026: +400. The 500 put in does not count.

## Year-end prices

- New read in the assets module, `assets.getYearEndPrices`. It reuses the existing Coinbase and Yahoo price history providers.
- It asks only for what is needed: each product held at a year end, plus the FX rates, for every closed year, including 2024 if something was already held then. All closed years load on the first open because "Year by year" shows them together.
- The price is the last close on or before 31 December, looking back 10 days to cover weekends and holidays.
- Coinbase has no price history for most USDC pairs (checked on 2027-01-01), so a product priced in USDC uses the close of its USD pair, which USDC tracks one to one.
- Cached per product and year, revalidated daily in the background **(call)**. A failed request, or one with no close in those 10 days, throws out of the cache function, so an outage or a gap is never stored.
- User-facing limits, as in News: 5 second timeout, one short retry, 4 requests at a time. The page does not wait for them: see Structure.
- The new cache key is added to the cache dev tool.

**When a price is missing:** use the last price the product was bought or sold at up to that day, or the current price if there is none. For an FX rate, use the current one. Every affected product shows an "Estimated" badge in the years that use that price, and the Result figure says it includes estimates. The page also offers "Try again". Nothing is estimated while the prices are still loading. The page never fails because of a price source.

## Structure

- `src/lib/portfolio/year-review.ts`: pure functions. One lists the prices needed, one builds the review of every year.
- `src/_bff/modules/assets/get-year-end-prices/`: controller and service.
- `src/modules/year-review/`: the components.
- The server sends the transactions and answers at once. The browser asks for the year-end prices and computes every year. Until they arrive, only the amounts that depend on them show a skeleton.
- The prices stay in the client cache until a full reload, so leaving the page and coming back, or changing year (client-only URL parameter `wrapp_year`), never repeats the request. If a price was missing, the next visit asks again.
- The chart inside the Monthly Purchases card moves to its own component so both pages use it. The Transactions page looks and works the same.
- A loading skeleton for the page itself.

## Tests

- Result across two years with buys, partial sales, rewards, fees and a USD asset.
- Money put in does not change the result.
- Products, sales and year totals agree with each other.
- A product held but not bought in the year, and one fully sold.
- Missing product price and missing FX rate: fallback and estimated flag.
- Current year: current prices, average over elapsed months, no comparison.
- Default year on 1 January, and an empty year.
- Price service: last close before a holiday, a failing source, nothing cached on failure.

## Left to the builder

Skeleton details, the sidebar icon, exact hint wording and component split, within the project conventions in `CLAUDE.md`. Update `CLAUDE.md` with the new page, the URL parameter and the cached read.
