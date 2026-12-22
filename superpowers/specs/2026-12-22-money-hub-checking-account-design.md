# Money Hub and Checking Account Tracking Design

## Intent and why

The user wants to know where the money in their main checking account (a Portuguese bank, read through Enable Banking) actually goes: what came in, what went out, and on what, month by month. Today the app only reads one bank connection (the emergency fund account) and keeps planned monthly expenses with a hardcoded category list.

This work does two things:

1. **Connect the checking account** next to the existing emergency fund connection, sync its balance and movements into the database, and categorize every movement (automatically where possible, editable by hand).
2. **Centralize the day-to-day money pages** into one page with tabs: Overview, Movements, Expenses (the current planned expenses page), Emergency Fund (the current card) and Categories. Categories move from code into the database and are shared by movements and planned expenses.

## Goals

- Connect a second bank account (purpose `CHECKING`) with its own bank env vars, without changing the emergency fund connection's behavior.
- Store booked checking account movements in the app's own table, so history survives the bank's ~90-day window.
- Sync balance and movements automatically twice a day, inside the PSD2 limit of 4 unattended reads per account per day.
- Assign a category to each incoming movement from user rules; leave it uncategorized when no rule matches.
- Let the user change a movement's category, and optionally turn that change into a rule for the merchant.
- Let the user create, rename, recolor and delete categories, and see and delete rules.
- Show a monthly overview: money in, money out, net for the month, current balance, spending by category, top merchants, and an in vs out trend over recent months.
- One page `/portfolio/money` with one route per tab; the old `/portfolio/expenses` and `/portfolio/emergency-fund` URLs redirect to their tabs.

## Non-goals

- No AI categorization. Bank movements are never sent to an LLM or other external service.
- No manual (non-bank) movements, no cash tracking, no splitting a movement across categories.
- No pending movements: only booked ones are stored.
- No "sync now" button for the checking account (the PSD2 quota is too small to spend on demand). Freshness is the cron plus the read done right after connecting.
- No planned vs actual comparison per category in this iteration (the shared categories make it cheap to add later).
- No budgets, alerts or notifications.
- No change to net worth, holdings or the dashboard KPIs: the checking balance is not part of net worth, same as the emergency fund.

## Anti-goals

- Losing or double-counting movements (a re-sync must never duplicate a row or overwrite a category the user chose).
- Breaking the emergency fund connection, its cron, its rate-limit handling or the Planning page that reads its balance.
- Naming the bank anywhere in code or UI copy (project rule: the bank's name only lives in env vars, UI copy says "checking account").
- Burning the daily PSD2 quota so that the emergency fund or the checking account ends up `RATE_LIMITED` every day.

## Constraints

- All project conventions in `CLAUDE.md` apply: Effect v4 services, controller/service/repository split, `@/` imports, English in all `.ts`/`.tsx` files, no em-dashes, Base UI shadcn components, helpers/constants in sibling files, `PageProps`/`LayoutProps`, `expireCacheTags` after mutations, `router.refresh()` on the client.
- UI copy is English, matching the rest of the app ("Money", "Movements", "Categories", "Checking account", "Uncategorized").
- Same Enable Banking app (`ENABLE_BANKING_APP_ID`, `ENABLE_BANKING_PRIVATE_KEY`) for both accounts; only the ASPSP differs.
- Page CSP only allows same-origin images: no merchant logos from external URLs.
- Formatters use the `pt-PT` locale. `hide_prices` hides amounts on every tab, as elsewhere.

## Approaches considered

**1. Second bank connection**

- **Picked: purpose column on `bank_connections`.** Add `purpose` (`EMERGENCY_FUND` | `CHECKING`), unique on `(user_id, purpose)`. The connect flow, callback and sync cron take the purpose. Reuses all the existing state/consent/rate-limit handling.
- Rejected: a separate table and module for the checking account. More isolation, but duplicates the connect flow, the errors and the sync statuses.

**2. Movements storage**

- **Picked (only sensible way): own `bank_transactions` table**, filled by the cron, incremental by date with an overlap, deduplicated by a stable external id.
- Rejected: reading Enable Banking live on page load. Spends the daily quota on every visit and loses everything older than the bank's window.

**3. Automatic categorization**

- **Picked: rules learned from corrections.** When the user re-categorizes a movement, they can save a rule "merchant pattern → category". Patterns are normalized merchant names, editable in the Categories tab.
- Rejected: hand-written keyword rules only (more control, manual work from day one); AI categorization (sends bank data to an external service, has a cost).

**4. Tabs**

- **Picked: one route per tab** under `/portfolio/money/*` with a shared layout that renders the tab bar. Each tab loads only its own data, every tab is linkable, and the bank callback redirects to its tab.
- Rejected: a single route with `?tab=` (would load every tab's data or need server-side branching).

## Design

### Data model (SQL files in `src/_bff/common/db/sql/`)

**`bank_connections` migration (`bank_connections_purpose.sql`)**

- Add `purpose text NOT NULL DEFAULT 'EMERGENCY_FUND' CHECK (purpose IN ('EMERGENCY_FUND', 'CHECKING'))`. Existing rows become `EMERGENCY_FUND`.
- Drop the `UNIQUE (user_id)` constraint, add `UNIQUE (user_id, purpose)`.
- Add `transactions_synced_at timestamptz` (last successful movements sync, `CHECKING` only).
- Run before deploying the code (the code upserts with `onConflict: 'user_id,purpose'`).

**`expense_categories` (`expense_categories.sql`)**

- `id uuid PK DEFAULT gen_random_uuid()`, `user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE`, `name text NOT NULL` (1 to 40 chars), `color text NOT NULL` (a key from the fixed palette, see Colors), `kind text NOT NULL CHECK (kind IN ('EXPENSE', 'INCOME'))` (set at creation, not editable afterwards), `legacy_key text` (the old `ExpenseCategory` enum value for seeded rows, null for user-created), `created_at timestamptz NOT NULL DEFAULT now()`.
- `UNIQUE (user_id, lower(name))` via a unique index.
- RLS: full CRUD on own rows (`auth.uid() = user_id`), like `payslips`.

**`category_rules` (`category_rules.sql`)**

- `id uuid PK`, `user_id uuid NOT NULL`, `pattern text NOT NULL` (normalized, see Normalization), `category_id uuid NOT NULL REFERENCES expense_categories ON DELETE CASCADE`, `created_at`.
- `UNIQUE (user_id, pattern)`. RLS: full CRUD on own rows.

**`bank_transactions` (`bank_transactions.sql`)**

- `id uuid PK`, `user_id uuid NOT NULL`, `connection_id uuid NOT NULL REFERENCES bank_connections ON DELETE CASCADE`, `external_id text NOT NULL`, `booking_date date NOT NULL`, `value_date date`, `amount numeric NOT NULL` (signed: negative = money out, positive = money in), `currency text NOT NULL`, `counterparty text` (raw creditor/debtor name), `description text` (remittance information joined with spaces), `merchant_key text` (normalized counterparty or description, used for rule matching), `category_id uuid REFERENCES expense_categories ON DELETE SET NULL`, `category_source text CHECK (category_source IN ('RULE', 'MANUAL'))`, `created_at`.
- `UNIQUE (connection_id, external_id)`. Index on `(user_id, booking_date DESC)`.
- RLS: select and update on own rows (update is how the user changes `category_id` / `category_source`). Inserts use the service-role client (cron, callback).

**Seed and migrate categories (`expense_categories_seed.sql`)**

- For every existing user with a `user_settings` row, insert the 13 current categories as `EXPENSE` with their current English labels, a palette color matching today's token, and `legacy_key` = the enum value, plus 3 `INCOME` categories with no legacy key: Salary, Refunds, Transfers in.
- Rewrite `user_settings.monthly_expenses`: each item's `category` (enum value) is replaced by `categoryId` (the matching row's id, looked up by `legacy_key`).
- Users with no categories yet (new users) get the same 16 seeded lazily by the service the first time categories are read (`ensureDefaultCategories`), so the app has no hardcoded defaults at read time apart from that seed list.

### Colors

Categories pick a color from a fixed palette of theme tokens, so charts stay legible in light and dark mode and `className` keeps using token classes. The palette is the current `expense-*` tokens (housing, food, transport, gym, bills, health, leisure, other, car, saving, vacation, investment, general), renamed to neutral keys `category-1` to `category-13` in `globals.css`, plus a few extra tokens if the user needs more than 13 distinct colors (builder may add up to 3 more). The `color` column stores the key (`category-4`). A constants map turns a key into `{ chartColor: 'var(--color-category-4)', swatchClassName: 'bg-category-4' }`. Colors may repeat across categories. Note: the light theme currently has no `--expense-gym` value (only dark does), so fix that while renaming.

### Bank module changes (`src/_bff/modules/bank/`)

- `BankPurpose` enum (`EMERGENCY_FUND`, `CHECKING`) in `src/types/BankConnection.ts`.
- `getEnableBankingConfig(purpose)`: shared app id and key; ASPSP from `ENABLE_BANKING_ASPSP_NAME/COUNTRY` for the emergency fund (unchanged) and new optional `ENABLE_BANKING_CHECKING_ASPSP_NAME/COUNTRY` for the checking account. Returns `null` when that purpose's vars are missing (the tab shows "Not configured").
- `bank.get` takes `{ purpose }` (default `EMERGENCY_FUND`, because `trpc.bank.get()` is called with no input in `src/app/portfolio/layout.tsx`, the dashboard page, the Planning page and the Emergency Fund page, and they must keep reading the emergency fund). Cache key and tag include the purpose.
- `bank.startConnection` takes `{ purpose }`. The OAuth `state` row is found by `(user_id, pending_state)` as today, and the row carries the purpose, so the callback knows which tab to redirect to (`/portfolio/money/emergency-fund` or `/portfolio/money/overview`).
- Account choice: the callback picks the session account whose `cash_account_type` is `CACC` (current account), else the first one, and logs a warning when the consent covers more than one account. Only that account is stored and synced; no account picker in the UI. (Builder call, see Calls.)
- The callback reads the purpose from the row found by `(user_id, pending_state)` before loading `getEnableBankingConfig(purpose)`. `upsertPendingState` takes the purpose and upserts with `onConflict: 'user_id,purpose'`.
- Callback for `CHECKING`: after saving the session, sync balance, then run the first movements sync with `date_from` = today minus 730 days (banks return whatever history they allow; the PSU is present so it does not count toward the unattended quota).
- Enable Banking provider: add `getAccountTransactions(config, accountUid, { dateFrom, continuationKey })` for `GET /accounts/{uid}/transactions`, following `continuation_key` until it is absent, same retry policy as balances (transient failures only), zod schema for the fields used (`entry_reference`, `transaction_id`, `transaction_amount { amount, currency }`, `credit_debit_indicator` (`CRDT` | `DBIT`), `status`, `booking_date`, `value_date`, `creditor.name`, `debtor.name`, `remittance_information`). The builder must verify the exact response shape against Enable Banking's API reference before writing the schema.
- External id: `entry_reference`, else `transaction_id`, else a SHA-256 of `booking_date|amount|currency|counterparty|description`. Keep only `status === 'BOOK'`.
- Sync of a `CHECKING` connection = balance read + movements read with `date_from` = (latest stored `booking_date` minus 7 days) or the 730-day start when there are none. Insert with `ON CONFLICT (connection_id, external_id) DO NOTHING` so re-synced rows never overwrite a user's category. New rows get a category from the rules at insert time (see Categorization). On success set `transactions_synced_at`.
- Status handling is unchanged and covers both reads: 429 → `RATE_LIMITED` (keep data, no retry), consent error → `EXPIRED`, other → `ERROR`. A failure in the movements read after a successful balance read still marks the connection with that status.
- Cron: the existing endpoint `POST /api/syncBankBalances` accepts an optional JSON body `{ "purpose": "EMERGENCY_FUND" | "CHECKING" }` (absent = `EMERGENCY_FUND`, so the existing cron keeps its behavior). `selectActiveConnections` filters by that purpose: without the filter the existing 3x/day cron would also read the checking account and go over the daily quota. A new cron job in `invoke_sync_bank_balances.sql` calls it with `CHECKING` at 07:00 and 19:00 (2 runs × 2 reads = 4 reads per day at most, assuming one page of movements; see Open risks). Cache tags for movements and the checking connection are expired after the run.

### New module: money (`src/_bff/modules/money/`)

Owns categories, rules and movements. Routes (all `protectedProcedure`):

- `money.getCategories` → the user's categories (seeded on first read if empty), sorted by name, each with its movement count and rule count (used by the delete confirmation).
- `money.createCategory({ name, color, kind })`, `money.updateCategory({ id, name, color })` (kind cannot change), `money.deleteCategory({ id })`. Duplicate names fail with `CategoryNameTakenError` (`CONFLICT`). Deleting a category used by a planned expense fails with `CategoryInUseError` (`CONFLICT`, message lists the planned expenses); deleting one used only by movements sets those movements to uncategorized (FK `SET NULL`) and removes its rules (FK `CASCADE`).
- `money.getMovements({ month })` → the month's movements for the checking connection, newest first. Client-side filters (category, money in/out, search text) over that month.
- `money.updateMovementCategory({ id, categoryId | null, createRule: boolean })` → sets `category_source = 'MANUAL'`. When `createRule` is true, upserts a rule `merchant_key → categoryId`, then runs the recompute below. Returns how many movements were updated so the UI can say "Applied to 12 other movements".
- `money.getRules()`, `money.updateRule({ id, pattern, categoryId })`, `money.deleteRule({ id })`.
- **Rule changes recompute categories:** after any rule create, update or delete, every movement of the user whose `category_source` is null or `RULE` is re-categorized against the full rule set (`pickCategory`), so the result never depends on the order rules were created. `MANUAL` movements are never touched. A personal account has a few thousand rows, so this runs in the service over the user's rows and writes only the rows that changed. The response says how many movements changed.
- `money.getOverview({ month })` → precomputed numbers for the Overview tab (see Overview). Computation in pure functions under `src/lib/money/` with tests.

Repository reads are wrapped in `unstable_cache` with per-user tags (`getMovements:<userId>`, `getCategories:<userId>`, `getRules:<userId>`), added to `CACHE_KEYS`. Mutations expire the relevant tags; the cron expires the global movements tag.

Settings module: `addExpense` / `removeExpense` and `storedExpensesSchema` switch from `category: ExpenseCategory` to `categoryId: string`. An item whose `categoryId` no longer exists is shown under "Uncategorized" in the Sankey (cannot happen through the UI because of `CategoryInUseError`, but the JSON is not enforced by the DB). The `ExpenseCategory` enum and `EXPENSE_CATEGORY_META` are removed once nothing uses them, except the seed list (name, color, legacy key) kept in `money.constants.ts`.

### Normalization and categorization (pure helpers with tests)

- `toMerchantKey(counterparty, description)`: take the counterparty when present, else the description; lowercase, strip accents, drop digits and common card/terminal noise tokens (e.g. `compra`, `pagamento`, `mb way`, `trf`, card masks), collapse whitespace, trim. The builder picks the noise list from real data after the first sync and keeps it in `money.constants.ts`.
- `pickCategory(merchantKey, rules)`: a rule matches when `merchantKey` contains `rule.pattern`; the longest matching pattern wins; no match → `null`. A new movement gets `category_source = 'RULE'` when matched, null otherwise.
- Rule patterns created from a correction default to the movement's full `merchant_key`; the user can shorten it in the Categories tab to make it broader.

### Pages and UI

**Route structure (`src/app/portfolio/money/`)**

- `layout.tsx`: renders the tab bar (Overview, Movements, Expenses, Emergency Fund, Categories) as links, active by pathname. Base UI Tabs styling, link-based.
- `page.tsx` redirects to `/portfolio/money/overview`.
- `overview/`, `movements/`, `expenses/`, `emergency-fund/`, `categories/` each have their own `page.tsx` reading through `createCaller()`.
- `src/app/portfolio/expenses/page.tsx` and `src/app/portfolio/emergency-fund/page.tsx` become `redirect()`s to their tabs. `EXPENSES_ROUTE_PATH` / `EMERGENCY_FUND_ROUTE_PATH` point to the new paths; the sidebar replaces the two entries with one "Money" entry; the dashboard Goals card links to the Emergency Fund tab.
- Month selection on Overview and Movements: a `money_month` nuqs param (`YYYY-MM`, default current month, `shallow: false` because the server fetches by month), with previous/next arrows and a month select limited to months that have movements.

**Overview tab** (`src/modules/money/overview/`)

```
[ Dec 2026 < > ]
Money in  2 450 €   Money out  1 980 €   Net  +470 €   Checking balance  3 120 € (updated 07:02)
[ Where it went: donut + legend with amounts and % ]  [ Where it came from: list ]
[ Top merchants (money out): 5 rows ]
[ Money in vs money out: bar chart, last 6 months ]
```

- Every movement lands in one bucket: its category, or "Uncategorized" (money out when negative, money in when positive).
- An `EXPENSE` category's spending = minus the sum of its movements' amounts, so a refund categorized "Food" reduces Food spending for that month. An `INCOME` category's total = the sum of its amounts.
- Money out = total of the expense buckets (including uncategorized out); money in = total of the income buckets (including uncategorized in). Net = money in minus money out, which equals the sum of all amounts in the month.
- A movement in the "wrong" direction for its category kind (e.g. a payment categorized Salary) simply reduces that bucket; no special case.
- Transfers to savings/investment accounts count as money out in their category (user decision).
- Two breakdowns: "Where it went" (expense buckets, donut) and "Where it came from" (income buckets, smaller list or bar).
- Checking account not connected: the tab shows the connect empty state (like the Emergency Fund card's), with the same states for "Not configured", expired consent (Reconnect) and "Daily limit reached".
- Charts with Recharts (already used for the Sankey).

**Movements tab** (`src/modules/money/movements/`)

- List grouped by day: date, merchant (counterparty or description), category chip (color swatch + name, or "Uncategorized"), signed amount (`text-success` for in).
- Filters: category, in/out, text search (client-only, `shallow: true`).
- Clicking a row opens a `Drawer` with the movement details and a category select. On change, a checkbox "Always use this category for <merchant_key>" (default on when the movement had no category). Save calls `updateMovementCategory`.
- `money_movement_id` param for a deep-linkable drawer, like transactions.

**Expenses tab**: the current `ExpensesCard`, reading categories from the DB instead of the enum. Planned expenses can only use `EXPENSE` categories (validated in `addExpense`).

**Emergency Fund tab**: the current `EmergencyFundCard`, unchanged except the bank callback redirect target.

**Categories tab** (`src/modules/money/categories/`)

- Categories list: swatch, name, number of movements, Edit and Delete. "Add category" opens a form drawer (name + color picker over the palette). Delete asks for confirmation and states how many movements become uncategorized; blocked with a message when planned expenses use it.
- Rules list: pattern → category, Edit (pattern and category) and Delete.

## Decided by the user

- Checking account via Enable Banking, emergency fund connection stays as is.
- Both: automatic category on arrival and manual editing of a movement's category; user-managed categories.
- One central page with tabs: Overview, Movements, Expenses, Emergency Fund, Categories. Expenses and Emergency Fund pages move into it.
- Categories move from code to the database and are shared with planned expenses.
- Transfers to savings and investment accounts count as money out, in a "Savings and investment" style category.
- Categories have a kind (expense or income); income gets its own categories; a refund categorized under an expense category reduces that category's spending.
- Approaches 1A (purpose column), 2 (own table), 3A (rules from corrections), 4A (route per tab).

## Calls made in this design (check while reading)

- Page name "Money" at `/portfolio/money`; UI copy in English.
- Only booked movements are stored; pending ones are ignored.
- First sync asks for 730 days of history; incremental syncs overlap 7 days.
- Checking account sync at 07:00 and 19:00 only; no manual sync button.
- Rule matching is "contains", longest pattern wins; manual categories are never overwritten by rules.
- Any rule change (create, edit, delete) recomputes all non-manual movements against the full rule set.
- When the consent covers several accounts, the current account (`CACC`) is used, else the first; no account picker.
- Deleting a category used by planned expenses is blocked; movements fall back to uncategorized.
- Category colors from a fixed token palette, colors may repeat.
- Movements are viewed one month at a time.
- Seeded income categories: Salary, Refunds, Transfers in. A category's kind cannot change after creation.

## Left to the builder

- Exact Enable Banking transactions response shape (verify against the API reference) and the merchant noise token list (from real data).
- Visual details of the tab bar, charts and empty states, within the existing design system.
- Whether the overview aggregates in SQL or in `src/lib/money/` over the month's rows (a personal account has a few hundred rows a month, either works; pure functions are preferred for testability).

## Open risks

- **Quota per call or per account.** PSD2 counts 4 unattended reads per account per day, but banks differ on whether a balances call and each transactions page count separately. If the checking account hits `RATE_LIMITED` regularly, drop to one sync a day (07:00) or stop reading the balance separately (derive it from the latest movement's running balance when the bank provides one).
- **History depth.** Some banks only return 90 days even at connection time; older months will simply be empty.
- **External id stability.** If the bank gives neither `entry_reference` nor `transaction_id`, the hash fallback can merge two identical movements on the same day (same amount, same merchant). Acceptable for a personal tracker; log when the fallback is used.
