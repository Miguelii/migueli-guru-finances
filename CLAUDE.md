# Personal Wallet

Personal crypto and stock portfolio tracker. Replaces an Excel-based workflow with automatic DCA calculations, P&L tracking, and portfolio analytics.

# Project Conventions

## Language

**ALL code must be written in English, no exceptions.**

This includes: variable names, function names, type names, constants, file names, code comments, JSDoc, inline strings used as identifiers (cache keys, error tags, enum values), and any other code artifact.

Human-facing UI copy and documentation may be in any language, but **everything inside `.ts` / `.tsx` files must be English.**

## General Rules

- Do not start a dev server unless explicitly asked
- Use always pnpm
- Store all specs in `superpowers/specs/` and implementation plans in `superpowers/plans/`. Never create them under `docs/`.
- NEVER use em-dashes ("—") in any writing: UI copy, code comments, docs, commit messages. Rephrase with commas, colons, parentheses, or separate sentences instead
- For shadcn components ALWAYS use `base-ui`, NEVER `radix-ui`
- JSDoc (with `@param` tags) only on helpers whose behavior isn't obvious from the name (e.g. `toInputDate`, `toDbDate`, `uploadAssetImage`). Self-descriptive functions (services like `createAsset`, controllers, repository CRUD) get no JSDoc; comment elsewhere only when there is context the code genuinely cannot express
- All images in `public/assets/` must be WebP: run `pnpm convert:webp` to convert

## Imports: ALWAYS use the `@/` alias

**Never** use relative imports (`./`, `../`). **Always** use the `@/` path alias (`@/*` → `./src/*`) for every import within `src/`:

```tsx
// ❌ Wrong: relative paths
import { createTransaction } from './create-transaction.service'
import { updateTransactionSchema } from '../transactions.dto'

// ✅ Correct: alias paths
import { createTransaction } from '@/_bff/modules/transactions/create-transaction/create-transaction.service'
import { updateTransactionSchema } from '@/_bff/modules/transactions/transactions.dto'
```

Import directly from the specific file. No barrel exports (`index.ts` files that re-export other files).

## Services (Effect-TS)

All services use `Effect.gen` generators instead of `try/catch` or custom `tryCatch` wrappers. For Effect questions use the `effect-ts` skill, or fetch `https://effect.website/llms-full.txt` via `WebFetch`.

The project is on **Effect v4**. Translate v3 snippets from older docs or the skill before using them: `Effect.catchAll` → `Effect.catch`, `Effect.orElse` → `Effect.catch`, `Either` / `Effect.either` → `Result` / `Effect.result`, `Schedule.intersect` → `Schedule.max([...])`, and `Cause` is a flat `cause.reasons` array (`Cause.findErrorOption`, `Cause.isDieReason`). Full guide: `https://github.com/Effect-TS/effect/blob/main/MIGRATION.md`

### Rules
- `Effect.fn('name')(function* () { ... })` for named services (better traces). tRPC services take `userId` / input args and never resolve the session
- `Effect.tryPromise` wraps any promise that can fail (Supabase queries, external APIs); `Effect.promise` wraps promises that are not expected to fail (e.g. `supabase.auth.getClaims()`)
- Supabase queries: always check both the `Effect.tryPromise` catch AND the returned `error` field
- Fail with `return yield* new SomeTaggedError(...)` (errors are yieldable) or `Effect.fail`. **Never `throw` inside `Effect.gen`**: it creates defects that bypass `Effect.catch` / `runEffect`
- Typed errors are `tagged()` classes (`src/_bff/common/errors/shared.errors.ts` for shared ones, `<module>.errors.ts` per module) carrying `cause`, an optional `message` and an `error_hash`. The explicit constructor return type on `tagged()` is required: without it `_tag` stays the unsubstituted generic and `Match.tag` / `Effect.catchTag` cannot discriminate the union
- `error_hash` is an `ErrorCode` member (random 8-char hash in `src/_bff/common/errors/error-codes.ts`) so client-visible messages correlate with server logs without leaking details
- tRPC services let typed errors reach `runEffect`. Fire-and-forget flows end with `Effect.catch` (log + safe fallback) and run with `Effect.runPromise`
- **Retries** on external APIs (Coinbase, Yahoo Finance): `Schedule.max([Schedule.exponential('2 second').pipe(Schedule.jittered), Schedule.recurs(2)])`, i.e. ~2s → ~4s, max 2 retries (see `update-tickers-prices.service.ts`). Use `Schedule.max` (recurs while every schedule recurs, longest delay wins) to cap retries and always add `Schedule.jittered`
- **User-facing reads** (news, events) run on the request path instead: `Effect.timeout(NEWS_SOURCE_TIMEOUT)` (5s) + `NEWS_RETRY_POLICY` (~500ms, 1 retry), both in `news.constants.ts`. The cron flows (prices, bank, snapshots) keep the 2s retry
- Every `fetch` inside `Effect.tryPromise` passes the `signal` (`try: (signal) => fetch(url, { signal })`), so `Effect.timeout` or fiber interruption cancels the HTTP request. `yahoo-finance2` takes no signal: the timeout cuts the fiber and the request finishes in the background
- Parallel work: `Effect.forEach(..., { concurrency: 'unbounded' })`

## tRPC: controllers, services, repositories

Each tRPC route is a **controller** (`<use-case>.controller.ts`) that delegates to an exported **service** (`<use-case>.service.ts`) in the same use-case folder. Data access lives in the module's **repository** (`<module>.repository.ts`).

```typescript
// 1) src/_bff/modules/transactions/create-transaction/create-transaction.controller.ts: thin tRPC binding
export const CREATE_TRANSACTION_PROTECTED_CONTROLLER = protectedProcedure
    .input(createTransactionSchema) // from transactions.dto.ts
    .mutation(({ ctx, input }) =>
        runEffect(createTransaction(ctx.user.id, input), 'createTransaction', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive // required, fails to compile if a case is missing
            )
        )
    )

// 2) src/_bff/modules/transactions/transactions.router.ts: module composition root
import 'server-only'

export const TRANSACTIONS_ROUTER = router({
    create: CREATE_TRANSACTION_PROTECTED_CONTROLLER,
    // ...
})

// 3) src/_bff/trpc/router.ts: appRouter namespaces the module routers
export const appRouter = router({
    transactions: TRANSACTIONS_ROUTER, // → trpcClient.transactions.create.useMutation()
    // ...
})
```

### Rules
- **Controllers** are thin: `.input(<schema>)` + `runEffect(...)` + the error→TRPC-code `Match` map. No `Effect.fn`, no business logic, no Supabase access. One per file, exporting exactly **one** constant: `<NAME>_PROTECTED_CONTROLLER` or `<NAME>_PUBLIC_CONTROLLER`
- **Input schemas** (zod) and their inferred types live in `<module>.dto.ts`, never in the controller
- **Services** are exported `Effect.fn(...)` functions holding the business logic. They create the Supabase client (`createDBServerClient`, choosing publishable vs service-role key), pass it into the repository and do the dual error check
- **Repositories** are plain functions receiving `supabaseClient: SbClient` (`src/_bff/common/db/types.ts`) as their first parameter and returning the query; reads are wrapped in `unstable_cache` (exception: `logs.repository.ts`, logs must always be fresh). One file per module, never imported by another module
- `runEffect` comes from `@/_bff/trpc/utils`; the `Match.value(error).pipe(… Match.exhaustive)` mapping lives in the controller file
- Use `protectedProcedure` (from `@/_bff/trpc/server`) for authenticated routes and pass `ctx.user.id` into the service. It reads `ctx.session()`, which `createContext` (`src/_bff/trpc/context.ts`) memoizes so `getSession()` runs once per request even for a batched `/api/trpc` call (React `cache()` does not dedupe in Route Handlers), and throws `401` when there is no user and `500` on infrastructure failure. Auth is enforced by the middleware, so **never** map `UnauthenticatedError` / `GetUserError` in the `Match`
- Use `publicProcedure` for unauthenticated routes (auth flows)
- Register controllers in the module's `<module>.router.ts` (exporting `<MODULE>_ROUTER`), and that router under its namespace in `src/_bff/trpc/router.ts`. Routers only compose, and start with `import 'server-only'`

### Calling from Server Components
Use the caller, no HTTP overhead:

```typescript
import { createCaller } from '@/_bff/trpc/caller'

const caller = await createCaller()
const transactions = await caller.transactions.getAll()
```

### Calling from Client Components
`trpcClient.<module>.<route>.useQuery()` / `.useMutation()` from `src/lib/trpc/index.ts`. The provider is `src/providers/trpc-provider.tsx` (mounted in `layout.tsx`, links `unauthorizedLink` → `httpBatchLink` → `/api/trpc`).

### Invalid session: forced sign-out
- `UNAUTHORIZED` (401) is reserved for an invalid session: never map business errors (e.g. wrong password → `BAD_REQUEST`) to it
- `createCaller()` redirects to `GET /api/auth/sign-out` on 401 (via `onError`), and the client `unauthorizedLink` (`src/lib/trpc/trpc-unauthorized-link.ts`) hard-navigates there
- That route (`force-sign-out.service.ts`) signs out locally and deletes all `sb-*` cookies, so it works even when the session is already dead
- `runEffect` upgrades PostgREST JWT rejections (`PGRST301` to `PGRST303`) to 401. `getSession` verifies the JWT locally with `auth.getClaims()` (no Auth round-trip with asymmetric keys; a revoked session stays valid until the access token expires) and only returns "no user" for invalid-session auth errors (network/5xx stay 500 so users aren't signed out by outages)

### Mutations and caching
- User mutations (create/update/delete services, the Update prices button, the bank callback, snapshot rebuilds) end with `expireCacheTags(<tag>)` (`src/_bff/common/cache/expire-cache-tags.helper.ts`, `revalidateTag(tag, { expire: 0 })`, immediate expiry) and the client calls `router.refresh()` on success. Never add `revalidatePath(PRIVATE_ROUTE_PATH, 'layout')`: `unstable_cache` stores the route's implicit tags, so it would expire the cached reads of every user. The `/portfolio` pages are dynamic, so there is no Full Route Cache to clear. Cron flows (`externalUpdateTickers`, `externalSyncBankBalances`, snapshot recording) also use `expireCacheTags` (immediate expiry), so the first render after a cron never serves stale data
- **Client Router Cache**: `experimental.staleTimes.dynamic = 300` in `next.config.ts` keeps the RSC payload of each visited URL in the browser for 5 minutes, so revisiting a page shows it at once (no `loading.tsx`, no server request). `router.refresh()` clears it, so every client mutation must call it on success (a full navigation such as sign-out also clears it). Data changed outside the user's own actions (the hourly price cron) can be up to 5 minutes older on a revisit
- Transactions cache entries carry two tags: the global `getAllTransactions` (only used by the dev cache tool: price updates never touch the `transactions` table, so they do not invalidate it) and a per-user `getAllTransactions:<userId>` (built via `getAllTransactionsCacheTag`, invalidated by that user's mutations). Assets keep a single global `getAssets` tag because the `data` table is shared across users
- **Dev tools** (`/portfolio/cache`, module `src/_bff/modules/cache/`): development-only page (`notFound()` elsewhere, sidebar group only in dev) to revalidate any `unstable_cache` key on demand via `cache.revalidate` (`revalidateTag(key, { expire: 0 })`). The service fails with `DevOnlyActionError` (`FORBIDDEN`) outside development. New cache keys must be added to `CACHE_KEYS` in `cache.constants.ts`
- Transactions inserts/updates/deletes are scoped by `user_id = userId` (explicit column filter on top of RLS)

## Backend module layout

All backend code lives under `src/_bff/modules/<module>/` (`assets`, `auth`, `bank`, `cache`, `logs`, `money`, `payslips`, `settings`, `transactions`):

- `<module>.router.ts`: module composition root, exports `<MODULE>_ROUTER`
- `<use-case>/<use-case>.controller.ts` + `<use-case>/<use-case>.service.ts`: one folder per route (e.g. `create-transaction/`). A use case with no tRPC route (plain HTTP handler, e.g. `external-update-tickers/`) has only the service
- `<module>.repository.ts`, `<module>.dto.ts`, `<module>.errors.ts`, `<module>.constants.ts`: module-wide data access, zod schemas, typed errors and constants
- `providers/<name>.provider.ts`: external API clients (Coinbase, Yahoo Finance)
- `<name>.helper.ts`: request-scoped or pure helpers (e.g. `get-session.helper.ts`, `upload-asset-image.helper.ts`)

**Dependency direction**: controller → service → (repository | provider | helper). Never import another module's controller or repository.

Shared backend infra: `src/_bff/common/db/` (Supabase clients, table/bucket names, the cron SQL), `src/_bff/common/errors/` (`shared.errors.ts`, `error-codes.ts`), `src/_bff/common/logger/`. The tRPC transport layer lives in `src/_bff/trpc/`: `server.ts` (procedures and the auth middleware), `utils.ts` (`runEffect`), `context.ts`, `router.ts` (`appRouter`) and `caller.ts` (`createCaller`). Its client half is frontend code: `src/lib/trpc/` and `src/providers/trpc-provider.tsx`.

`import 'server-only'` goes on every router and on any file that must never reach the client bundle (secrets, cookies, service-role access), e.g. `caller.ts`, `db.utils.ts`, `*.server.ts`.

## Supabase

- **Tables**: `data` (ticker metadata and current prices, `TickerData`, shared by all users), `transactions` (buy/sell/reward/fee rows, `Transaction`, per user, list index and RLS checks in `sql/transactions_indexes.sql`), `payslips` (net salary + meal allowance per month, `Payslip`, per user, `UNIQUE (user_id, year, month)`, full RLS CRUD on own rows, schema in `sql/payslips.sql`), `user_settings` (one row per user: nullable `net_monthly_salary_eur` / `emergency_fund_goal_eur` and the `monthly_expenses` JSON array, RLS select/insert/update on own row, schema in `sql/user_settings.sql`, migration for older tables in `sql/user_settings_expenses.sql`), `bank_connections` (Enable Banking session + last synced cash balance, `BankConnection`, one row per user and `purpose`: `EMERGENCY_FUND` or `CHECKING`, `UNIQUE (user_id, purpose)`, RLS select-only, written with the service-role client, `sql/bank_connections_purpose.sql`), `bank_transactions` (booked movements of the checking account, signed `amount`, unique `(connection_id, external_id)`, RLS select and category update on own rows, inserted with the service-role client, `sql/bank_transactions.sql`), `expense_categories` (the user's categories, `kind` `EXPENSE` or `INCOME`, `color` a `category-1..16` palette key, `UNIQUE (user_id, name)`, RLS full CRUD on own rows, `sql/expense_categories.sql` and the seed `sql/expense_categories_seed.sql`), `category_rules` (merchant pattern → category, `UNIQUE (user_id, pattern)`, `sql/category_rules.sql`) and `logs` (BFF logs, `LogEntry`, RLS enabled with no policies so only the service-role client reads and writes it, schema in `sql/logs.sql`). `logs` is shared with another app in the same Supabase project: every insert writes `project: LOGS_PROJECT` (`'wallet'`, `src/_bff/common/db/types.ts`) and every read filters by it
- **Storage**: bucket `public_assets` holds asset logos. Uploads are converted to WebP (`upload-asset-image.helper.ts`) and served through `GET /api/asset-logo` because the page CSP only allows same-origin images; build URLs with `buildLogoUrl`
- **Server client**: `createDBServerClient(useSecretKey?, hooks?)` in `src/_bff/common/db/db.utils.ts`. Always create a new client per request (required for Fluid compute)
  - Default: `@supabase/ssr` with cookie-based session (RLS applies)
  - `useSecretKey = true`: service-role client that bypasses RLS, with no session. Only for writes to shared data (asset create/update/delete, ticker price updates) and server-to-server flows
  - `hooks.onGetAll` / `hooks.onSetAll` run **after** the default cookie handlers (`sbProxy` uses `onSetAll` to sync cookies onto the proxy request/response)

### Automatic price updates
- `POST /api/updateTickers` is a plain HTTP endpoint for the Supabase cron: the route calls `externalUpdateTickers` (`external-update-tickers.service.ts`), authorized by the `x-api-key` header only (timing-safe `verifyApiKey`), which does not fit `protectedProcedure`
- The FE "Update prices" button uses the `assets.updateTickersPrices` mutation (`update-tickers-prices.service.ts`) instead. Both fetch Coinbase (crypto) and Yahoo Finance (stocks/ETFs), update the `data` table and revalidate the caches
- **Cron**: the `invoke_update_tickers()` SQL function (`src/_bff/common/db/sql/invoke_update_tickers.sql`) calls the endpoint every hour via `pg_net`
- **Secrets**: API key and endpoint URL are stored in Supabase Vault (`update_tickers_api_key`, `update_tickers_url`)

### Bank balance (emergency fund and checking account)
- Read through **Enable Banking** (PSD2 aggregator, free personal tier), module `src/_bff/modules/bank/`. Every API call is authenticated by an RS256 JWT signed with the app private key (`enable-banking-jwt.helper.ts`)
- Env vars `ENABLE_BANKING_APP_ID`, `ENABLE_BANKING_PRIVATE_KEY` (PEM in any format, see `toPrivateKeyPem`), `ENABLE_BANKING_ASPSP_NAME`, `ENABLE_BANKING_ASPSP_COUNTRY` are optional: while any is missing (or `NEXT_PUBLIC_VERCEL_URL`, used for the callback URL) `bank.get` returns `isConfigured: false` and the card shows a "Not configured" empty state. The cron endpoint also needs `NEXT_SYNC_BANK_SECRET_KEY`
- **The bank is never named in the code**: its name only lives in `ENABLE_BANKING_ASPSP_NAME` (emergency fund) and `ENABLE_BANKING_CHECKING_ASPSP_NAME` / `ENABLE_BANKING_CHECKING_ASPSP_COUNTRY` (checking account, optional, same app id and key), and UI copy stays generic ("bank account")
- **Two connections per user**, told apart by `BankPurpose` (`src/types/BankConnection.ts`): `bank.get`, `bank.startConnection` and the cron take an optional `purpose` that defaults to `EMERGENCY_FUND`, so the emergency fund flow is unchanged. `getEnableBankingConfig(purpose)` picks the env vars. The callback reads the purpose from the connection row and redirects to `/portfolio/emergency-fund` or `/portfolio/overview`
- Connect flow: `bank.startConnection` stores an OAuth `state` and returns the bank URL, the bank redirects to `GET /api/bank/callback`, which validates the `state`, creates the session and reads the balance once
- **PSD2 limits**: max 4 unattended reads per day (the cron `invoke_sync_bank_balances.sql` runs the emergency fund 3x/day and the checking account `sync-checking-account` at 07:00 and 19:00, both calling `POST /api/syncBankBalances` with a `{ purpose }` body: each purpose only syncs its own connections) and some banks cap consents at 90 days (requested for 89). The card asks to renew 14 days before expiry. A 429 (quota used up) is `EnableBankingRateLimitError`: never retried, stored as `RATE_LIMITED` (not `ERROR`), so the card keeps the last balance with a "Daily limit reached" badge and no Reconnect button
- The emergency fund balance is shown in the Emergency Fund card (`src/modules/emergency-fund/`) on the Money page tab `/portfolio/emergency-fund` (the old `/portfolio/emergency-fund` redirects there) and is NOT part of holdings or net worth
- **Checking account movements**: the sync reads the balance and the booked movements (`status === 'BOOK'`, first sync up to 730 days, then from the last sync minus a 7 day overlap) into `bank_transactions` with `insert ... ignoreDuplicates` on `(connection_id, external_id)`, so a category the user set by hand is never overwritten. The account used is the `CACC` one (`pickAccount`), and the checking connection reuses the status helpers, badges and the Connect button of the emergency fund (`CheckingAccountState`)

### News and events (`/portfolio/news`)
- Module `src/_bff/modules/news/` (`news.get`, `news.getEvents`, input: the open-position tickers from `getOpenPositionTickers`). Both services never fail: a broken source or asset is logged and left out
- **News**: Yahoo Finance `search` (crypto under `<BASE>-USD`, nothing for ETFs) plus the public Google News RSS (personal non-commercial use), searched by the cleaned Yahoo name and by the asset's optional `news_keywords` (`data.news_keywords`, set in the Watchlist drawer, SQL in `data_news_keywords.sql`). `mergeNews` dedupes per asset, keeps 30 days and reserves slots for the keyword results (shown with a "Your search" badge)
- **Events**: Yahoo `quoteSummary` `calendarEvents` (earnings, ex-dividend, dividend payment), stocks only
- Per-asset results are cached with `unstable_cache` (`getAssetNews` 1h, `getAssetEvents` 12h); a fetch where every source failed throws out of the cache function so outages are never cached as "no news"
- Links from feeds are rendered only when `https:` (`isSafeUrl`); no thumbnails (the CSP only allows same-origin images)

### Logs
- `Logger({ level, prefix, message?, error?, metadata?, userId? })` (`src/_bff/common/logger/logger.ts`) is the only way to log in the BFF: `prefix` is the source (e.g. `trpc`, `syncBankBalance`), ids and context go in `metadata` / `userId`, never interpolated into the message
- It always writes to the console and, only when `NODE_ENV === 'production'`, inserts into `logs` via `after()` (plain fire-and-forget outside a request scope). `serializeError` keeps tagged error fields (`_tag`, `error_hash`, `cause`) and trims plain stacks to 4 lines
- **Retention**: the `purge_old_logs()` SQL function (`src/_bff/common/db/sql/purge_old_logs.sql`) deletes logs older than 30 days, scheduled daily at 03:00 UTC via `pg_cron`
- `runEffect` logs every failed tRPC call (`prefix: 'trpc'`, `message: <context>`), so services only log what they recover from themselves
- `/portfolio/logs` (`src/modules/logs/`, default range `30d`) is a Vercel-style explorer: range and search refetch on the server (`logs.getAll`, max 1000 rows), level/source/selected row are client-only (`shallow: true`) filters over the fetched rows. Any signed-in user can see every log for now

## Portfolio data

- **User settings** (`/portfolio/settings`, module `settings`): there are no default values in the app: `settings.get` returns `null` for each value until the user saves it (`toUserSettings`), and `settings.update` upserts the row. Consumers show a "Set a goal in Settings" / "not set" state for `null`. Pages read them through the caller and pass them down: the emergency fund goal (Emergency Fund card, dashboard Goals card) and the House planner starting salary. Never hardcode these values in components
- **Expenses** (`/portfolio/expenses`, `src/modules/expenses/`): recurring monthly expenses live in `user_settings.monthly_expenses` (`{ id, name, amountEur, categoryId }[]`, `categoryId` points to `expense_categories`, `Expense` in `src/types/Expense.ts`). `settings.addExpense` fails with `ExpenseCategoryInvalidError` when the category is missing or is an income category; an expense whose category was deleted shows under "Uncategorized". `settings.addExpense` / `settings.removeExpense` read the list uncached, change it and upsert it back; reads parse it with `storedExpensesSchema`, which drops invalid items. The page draws a Recharts `Sankey` (net salary from settings + meal allowance of the newest payslip → Income → categories → expenses, plus Left over or a Shortfall source). Category colors are the `category-1..16` palette tokens in `globals.css` (`CATEGORY_COLOR_META` in `src/lib/money/category-colors.ts`)

- Assets are dynamic: created in-app via the Watchlist "Add asset" form (`assets.create` mutation). The `Ticker` enum in `src/types/core/Ticker.ts` only covers the long-standing ones
- Transaction types: `BUY`, `SELL`, `REWARD`, `FEE`
- Pure functions for all calculations, no side effects. The portfolio engine lives in `src/lib/portfolio/`
- **FIFO** realized G/L (chronological lots, oldest sold first, matches Portuguese tax rules) in `fifo.ts`. `avg_cost_per_share` of the remaining position is the weighted average of the remaining lots; REWARD transactions enter as zero-cost lots
- **Ordering**: transactions are fetched `buy_date` descending from Supabase for display. Holdings calculations sort ascending internally (on equal dates acquisitions go before sells), so they are input-order independent
- **Multi-currency** (EUR/USD/USDC per asset) with historical FX: costs and realized G/L convert to EUR at each transaction's `exchange_rate` (EUR per 1 USD/USDC at transaction date, e.g. `0.87`; fallback: current rate when absent), market value converts at the current rate
- EUR conversion happens ONLY in `src/lib/portfolio/` (`fifo.ts`, `calculations.ts`, `transactions-summary.ts` for transaction values, month totals and the monthly purchases chart): `HoldingSummary` carries precomputed `_eur` fields and UI components consume them as-is (never convert in components)
- **Capital gains tax** (`src/lib/portfolio/capital-gains-tax.ts`): rates per BUY (each lot's own holding period). Crypto 28% until 1 year, then exempt; ETFs and stocks 28% → 25.2% after 2 years → 22.4% after 5 → 19.6% after 8. The transactions list shows the current rate and the next step, the detail drawer the full bracket timeline
- **Staking**: the Staking card (dashboard side column, under Top movers) estimates yearly rewards from a fixed APY per asset (`STAKING_APY` in `src/modules/staking/staking-card.constants.ts`) on the whole position (`current_value_eur * apy`, no compounding). Change a rate or add an asset there
- Formatters use `Intl` / `toLocale*String` with the `pt-PT` locale, not date-fns

## Year review (`/portfolio/year-review`)

- The page is called "SpotifyIshWrapp" in the sidebar and the title, but it is a regular dashboard page (module `src/modules/year-review/`): one year at a time from `FIRST_YEAR` (2025, in `src/lib/constants/transactions.ts` with `MONTH_LABELS`) to the current one ("so far", with current prices). Investments only
- Calculations are pure functions in `src/lib/portfolio/year-review.ts` and `year-end-valuation.ts`. Result of a product in a year = what its sales realized plus how much its unrealized gain moved between the two year ends, so money put in never counts as profit. Its percentage (`resultPct`) divides that by the value at the start of the year plus the purchases of the year (`null` with only free rewards). The results of all years add up to realized plus unrealized on the dashboard, except for gains made before `FIRST_YEAR` and for assets removed from the Watchlist (the dashboard values them at 0, this page at the last trade price). Never filter transactions by year before FIFO, and read the year from the `buy_date` string, never from a `Date`
- **Year-end prices**: `assets.getYearEndPrices` (input from `getYearEndPriceRequests`) reads the last close on or before 31 December from Coinbase / Yahoo and caches it per product and year. USDC products use their USD pair (Coinbase has no history for most USDC pairs). A missing price is logged and never cached
- The server sends the transactions and the browser asks for the prices (`useYearReviews`), so the page opens at once: only the amounts that depend on them (`SignedAmount` with `isLoading`) show a skeleton. React Query keeps them in memory until a full reload (`staleTime` and `gcTime` infinite), so coming back to the page or changing year never asks again. If one is missing, the page uses the last trade price (or the current price / FX rate) with an "Estimated" badge, offers "Try again" and asks again on the next visit

## Money pages (route group `(money)`)

- One route per tab under the route group `src/app/portfolio/(money)/` (`overview`, `movements`, `expenses`, `emergency-fund`, `categories`). The group name is only for organization and does not appear in the URL, so every tab lives at `/portfolio/<tab>`; the group layout renders `MoneyTabs` (`src/modules/money/money-tabs/`, tab links keep only `hide_prices` and `money_month`). The sidebar has a single "Money" item (Overview) that stays active on every tab through `alsoActiveOn` (`isNavItemActive`)
- Backend module `src/_bff/modules/money/` (`money.getCategories` / `createCategory` / `updateCategory` / `deleteCategory`, `getMovements` / `getMovementMonths` / `updateMovementCategory`, `getRules` / `updateRule` / `deleteRule`, `getOverview`). Categories are seeded per user on first read (`DEFAULT_CATEGORIES`) and have a `kind`: spending categories feed "Money out", income categories feed "Money in". A category used by a planned expense cannot be deleted (`CategoryInUseError`); deleting one turns its movements into "Uncategorized" and removes its rules
- **Categorization**: a movement gets its category from the rules when synced (`pickCategory`: the longest pattern contained in the normalized merchant key wins, an empty pattern never matches). The key comes from `toMerchantKey` (`src/lib/money/merchant-key.ts`: lowercase, no accents, digits and noise tokens removed). Setting a category by hand stores `category_source = 'MANUAL'`; with "Always use this category" it also upserts a rule. Creating, editing or deleting a rule re-runs `applyRules`, which only touches non-manual movements
- **Overview math** (`src/lib/money/month-overview.ts`): an expense category's spending is minus the sum of its movements (a refund reduces it), an income category's total is the sum, and uncategorized movements go to the `null` bucket by sign. Months are `YYYY-MM` string slices of `booking_date`, never a `Date` (a UTC shift would move the 1st into the previous month); the current month uses the Europe/Lisbon timezone
- Planned expenses and movements share the categories, so colors, names and the Uncategorized fallback behave the same in both

## App shell and dashboard

- Shell (`src/app/portfolio/layout.tsx`): icon-rail sidebar (`AppSidebar`, collapsed until the user expands it, state in the `sidebar_state` cookie), sticky top bar (`src/components/app-header/`: sidebar toggle, last price update, Update prices, Overview, hide prices, theme) and `PageHeading`, which titles every page from its sidebar entry (none on the dashboard)
- The greeting reads `auth.me` (`get-current-user`): the name from the auth metadata (`full_name` / `name` / `display_name`, parsed with zod). Without a name the greeting has no name
- Dashboard (`/portfolio`, `src/modules/dashboard/`): greeting, KPI cards with sparklines (net worth, invested, unrealized gain), asset class cards (crypto, ETFs, stocks: value, share, invested, unrealized and realized, `src/modules/summary/`), Performance chart (month-end snapshots plus the live point via `withLiveSnapshot`), Allocation overview (by type / by asset), Recent transactions, a receipt-style Last transaction card, Goals (emergency fund), Top movers and Staking. Rows link to the transaction drawer via `buildTransactionHref`

## Code placement: helpers and constants

| Consumers | Where it lives |
| --- | --- |
| One component | Sibling `<component-name>.helpers.ts` (helpers) and `<component-name>.constants.ts` (constants), **never inline in the component file**. Example: `transactions-card/index.tsx` imports from `transactions-card.helpers.ts` and `transactions-card.constants.ts` |
| 2+ frontend modules | `src/lib/<area>/` (`portfolio/`, `utils/`, `constants/`, `core/`) |
| One backend module | `<module>.constants.ts` or a `<name>.helper.ts` in that module |

The component helpers/constants split is **strictly mandatory, no exceptions**.

## Components

- Lazy components (`next/dynamic`) live in a `'use client'` sibling `<component>.lazy.ts` (`ssr: false` is rejected in Server Components, and `.constants.ts` files may be imported by them) and are rendered only once opened, via the `useHasOpened` latch (`src/hooks/use-has-opened.ts`)
- React 19: use `use()` instead of `useContext()`, and pass `ref` as a regular prop (no `forwardRef`)
- Server Components by default; add `"use client"` only when state, effects, or browser APIs are needed
- **Drawers** use `Drawer` (`src/components/ui/drawer.tsx`, Base UI `Drawer`): a bottom sheet with a drag handle and swipe-down to dismiss below `md`, a right side panel from `md` up. Form drawers wrap `DrawerFormLayout` (title + close button, scrollable body, Cancel and the primary action pinned at the bottom) inside their `<form>`. `Sheet` is only for the left panels (mobile sidebar, log filters)

### Props: ALWAYS use a named `type Props`

**Never** inline the type directly in the function signature. **Always** declare a named `type Props` above the component:

```tsx
// ❌ Wrong: inline type in signature
export function MyComponent({ name, email }: { name?: string; email?: string }) { ... }

// ✅ Correct: named type above the component
type Props = {
    name?: string
    email?: string
}

export function MyComponent({ name, email }: Props) { ... }
```

### Styling: ALWAYS use `cn()` with object syntax for conditional classes

**Never** use template literals or ternaries inside `className`:

```tsx
// ❌ Wrong
className={`text-xs font-medium ${isPositive ? 'text-success' : 'text-destructive'}`}

// ✅ Correct
className={cn('text-xs font-medium', {
    'text-success': isPositive,
    'text-destructive': isNegative,
    'text-muted-foreground': isNeutral,
})}
```

### Styling: ALWAYS use theme tokens
- Tailwind token classes (`bg-background`, `text-primary`), never raw `var()` in `className`
- Theme colors live in `src/styles/globals.css` (`@theme inline`, OKLch), including `success`, `warning`, `brand` (the blue accent for links, the active nav item and highlights; `primary` stays the near-black button color), the chart colors `chart-1` to `chart-5` and the asset type colors `asset-crypto` / `asset-etf` / `asset-stock` / `asset-cambio` (mapped per type in `src/lib/constants/asset-types.ts`)
- Cards are rounded (`--radius: 0.625rem`, `Card` uses `rounded-xl` + the `shadow-card` token). The torn paper edge of the receipt card is the `receipt-edge` utility in `globals.css`
- Typography tokens live in `src/styles/theme-typographic.css`

## Next.js Page & Layout Props

**ALWAYS** use the generated typed helpers. **NEVER** define props manually with raw types.

```tsx
// ✅ Correct: page
type Props = PageProps<'/portfolio/transactions'>

// ✅ Correct: layout
type Props = LayoutProps<'/portfolio'>

// ❌ WRONG: never do this, not even for dynamic routes
type Props = { params: Promise<{ slug: string }> }
type Props = { params: { slug: string }; searchParams: { q: string } }
```

Rules:
- The string must match the exact route path relative to `src/app/` (without the filename)
- These types are auto-generated (`pnpm typecheck` runs `next typegen` first). If a new route isn't there yet, regenerate; never write the type by hand

## URL state (nuqs)

- `NuqsAdapter` wraps the app in `layout.tsx` with `shallow: false` (param changes trigger server re-renders). Client-only filters opt into `shallow: true` in their `useQueryState` call
- Parsers live in `src/lib/core/searchParams.ts` (`createSearchParamsCache` + `parseAs*`), with the URL key mapping exported as `paramsUrlKeys` for server and client
- Server Components read params via `searchParamsCache.parse(props.searchParams)`; Client Components read/write them via `useQueryState`
- Transactions page (`src/modules/transactions/`): `filter_asset`, `filter_type` and `transaction_id` (detail drawer with Edit/Delete, deep-linkable) are client-only; `filter_year` drives the Monthly Purchases chart
- Positions page (`src/modules/positions/`): `positions_type`, `positions_sort`, `positions_fees` and `positions_id` (detail drawer, deep-linkable) are client-only filters over the holdings rendered by the server
- News page (`src/modules/news/`): `news_asset` is a client-only filter shared by the feed and the calendar
- Money page (`src/modules/money/`): `money_month` (`YYYY-MM`, no module-level default, pages fall back to `currentMonthKey()`) is a server param read by Overview and Movements through the `MonthPicker`; `money_movement_id` (movement drawer), `movements_category`, `movements_direction` and `movements_search` are client-only filters
- Payslips page (`src/modules/payslips/`): `payslips_year` is a client-only filter (defaults to the newest year with payslips). The table always shows the 12 months; a duplicate month fails with `PayslipMonthTakenError` (`CONFLICT`), shown inline on the Month field
- Year review page (`src/modules/year-review/`): `wrapp_year` is a client-only filter (defaults to the newest year with transactions, also when the year in the URL does not exist)

## Security and bot protection

- Page CSP is set by `set-csp.ts` in the proxy (documents only, CSP is inert on subresources)
- Static assets are excluded from the proxy via `matcher` in `proxy.ts`. Their headers (nosniff, HSTS, X-Frame-Options, Referrer-Policy, plus the `/sw.js` worker CSP + no-cache) come from `headers()` in `next.config.ts` (CDN-level, no proxy invocations)
- `/_next/image` caching is governed solely by `images.minimumCacheTTL` (1 year)
- **Vercel BotId** (`botid` package): `withBotId()` wraps `next.config.ts`, and `instrumentation-client.ts` calls `initBotId()` for `/api/updateTickers`, `/api/trpc/*`, `/portfolio` and `/` (all POST). Server-side `checkBotId()` is currently disabled (commented out in `login.service.ts` and `update-tickers-prices.service.ts`). BotId always returns `isBot: false` in development; Deep Analysis is enabled via Vercel Dashboard → Firewall → Rules

## Tooling

```
pnpm lint          # oxlint (via vp lint)
pnpm fmt           # oxfmt (via vp fmt)
pnpm typecheck     # next typegen + tsc --noEmit
pnpm check         # lint + typecheck + tests
pnpm knip          # dead code / unused exports (knip.json)
pnpm test          # Vitest single run (via vp test run)
pnpm test:watch    # Vitest watch mode
pnpm test:coverage # Vitest with coverage
pnpm convert:webp  # convert non-WebP images in public/assets to WebP
```

- **vite-plus**: `vite.config.ts` is the single config for lint (oxlint), fmt (oxfmt) and test (Vitest). Read it for the exact rules instead of duplicating them here
- **Formatting**: no semicolons, single quotes, 4-space indent, 100 char width, ES5 trailing commas
- **Tests**: Vitest with jsdom and globals (`describe`, `it`, `expect` without imports), setup in `src/tests/setup.ts`. Tests live in a `__tests__/` folder next to the code under test. Files importing `server-only` must mock it: `vi.mock('server-only', () => ({}))`
- **Pre-commit (Husky)**: `pnpm fmt`, stage all changes (`git add -A`), `pnpm check`, `pnpm knip`
