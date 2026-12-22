# Money Hub and Checking Account Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the checking account through Enable Banking, store and categorize its movements, and merge Expenses and Emergency Fund into one `/portfolio/money` page with Overview, Movements, Expenses, Emergency Fund and Categories tabs.

**Architecture:** `bank_connections` gains a `purpose`; the bank module syncs `CHECKING` balance plus movements into `bank_transactions`. A new `money` BFF module owns categories (DB, with a kind), rules and movements; pure functions in `src/lib/money/` do merchant normalization, rule matching and the monthly overview. One route per tab under `src/app/portfolio/money/` with a shared tab layout.

**Tech Stack:** Next.js App Router, tRPC, Effect v4, Supabase (Postgres + RLS), zod, nuqs, Recharts, Base UI shadcn, Vitest.

**Spec:** `superpowers/specs/2026-12-22-money-hub-checking-account-design.md` (read it before any task).

## Global Constraints

- Every rule in `CLAUDE.md` applies: `@/` imports only, no barrels, English in all `.ts`/`.tsx`, no em-dashes anywhere, Base UI (never Radix), named `type Props`, `cn()` object syntax, theme token classes only, component helpers/constants in sibling `.helpers.ts` / `.constants.ts` files.
- Services: `Effect.fn('name')`, dual Supabase error check, `return yield* new XError(...)`, never `throw` in `Effect.gen`. Each new error class is `tagged()` with a new random 8-char `ErrorCode` member.
- Controllers: one exported `<NAME>_PROTECTED_CONTROLLER` per file, `Match.exhaustive` error map, never map `UnauthenticatedError`.
- Mutations end with `expireCacheTags(<per-user tag>)`; client calls `router.refresh()` on success. New cache keys go in `CACHE_KEYS` and `CACHE_KEY_DESCRIPTION`.
- The bank's name never appears in code or UI copy. UI copy is English ("Money", "Movements", "Categories", "Checking account", "Uncategorized").
- `bank.get` with no input must keep returning the emergency fund connection.
- The emergency fund cron (empty body) must only read `EMERGENCY_FUND` connections.
- Bank movements are never sent to any external service other than Enable Banking.
- Amounts: `pt-PT` formatters, `hide_prices` hides every amount.
- Tests in `__tests__/` next to the code; files importing `server-only` mock it.
- Low RAM: while working run only the affected test file (`pnpm test <path>`); run `pnpm check` and `pnpm knip` only in the final task.

## Review Focus

- **Empty rule pattern.** A merchant key that normalizes to `''` (all digits, only noise tokens) must never become a rule, and `pickCategory` must ignore empty patterns, otherwise one rule matches every movement. Tests in Task 2 and Task 8.
- **Re-sync overlap.** The 7-day overlap re-reads movements the user already categorized by hand; the insert must skip existing `(connection_id, external_id)` rows, not update them. Test in Task 5.
- **Sign of amounts.** Enable Banking sends a positive `amount` plus `credit_debit_indicator`; some banks send a negative amount with `DBIT`. Both must store a negative number. Test in Task 2.
- **Month boundary.** `booking_date` is a plain date: grouping by month must use the `YYYY-MM` prefix, never `new Date()` (a UTC shift moves `2026-12-01` into November). Test in Task 3.
- **Deleted or unknown category.** A movement or planned expense whose `categoryId` is not in the category list lands in "Uncategorized" instead of crashing or disappearing. Tests in Task 3 and Task 10.

---

## File Structure

```
src/_bff/common/db/sql/
  bank_connections_purpose.sql      (new) purpose column, unique (user_id, purpose), transactions_synced_at
  expense_categories.sql            (new) table + RLS
  category_rules.sql                (new) table + RLS
  bank_transactions.sql             (new) table + index + RLS
  expense_categories_seed.sql       (new) seed 16 categories per user, rewrite monthly_expenses
  invoke_sync_bank_balances.sql     (modify) add the CHECKING cron job
src/types/
  BankConnection.ts                 (modify) BankPurpose, purpose, transactions_synced_at
  Money.ts                          (new) CategoryKind, CategorySource, Category, CategoryRule, Movement, MonthOverview
  Expense.ts                        (modify) category -> categoryId, remove ExpenseCategory enum
src/lib/money/
  category-colors.ts                (new) palette keys -> chart color + swatch class
  merchant-key.ts                   (new) toMerchantKey
  pick-category.ts                  (new) pickCategory, recomputeCategories
  month-overview.ts                 (new) computeMonthOverview, computeMonthlyTrend
  month.ts                          (new) month helpers (YYYY-MM)
src/_bff/modules/bank/              (modify) purpose everywhere, transactions provider + sync
  helpers/map-transaction.helper.ts       (new) Enable Banking transaction -> row
  helpers/sync-checking-transactions.helper.ts (new)
src/_bff/modules/money/             (new module) categories, rules, movements, overview
src/app/portfolio/money/            (new routes) layout + 5 tabs
src/modules/money/                  (new UI) tabs, overview, movements, categories
```

---

### Task 1: Database schema and shared types

**Files:**

- Create: the five new SQL files listed above
- Modify: `src/types/BankConnection.ts`, `src/_bff/common/db/types.ts`
- Create: `src/types/Money.ts`, `src/lib/money/category-colors.ts`
- Test: `src/lib/money/__tests__/category-colors.test.ts`

**Interfaces:**

- Produces:
    - `enum BankPurpose { EmergencyFund = 'EMERGENCY_FUND', Checking = 'CHECKING' }`; `BankConnection` gains `purpose: BankPurpose` and `transactions_synced_at: string | null`.
    - `DBTables.EXPENSE_CATEGORIES = 'expense_categories'`, `CATEGORY_RULES = 'category_rules'`, `BANK_TRANSACTIONS = 'bank_transactions'`.
    - `src/types/Money.ts`:
        ```ts
        export enum CategoryKind {
            Expense = 'EXPENSE',
            Income = 'INCOME',
        }
        export enum CategorySource {
            Rule = 'RULE',
            Manual = 'MANUAL',
        }
        export type Category = {
            id: string
            name: string
            color: CategoryColorKey
            kind: CategoryKind
        }
        export type CategoryWithUsage = Category & {
            movementCount: number
            ruleCount: number
            plannedExpenseCount: number
        }
        export type CategoryRule = { id: string; pattern: string; categoryId: string }
        export type Movement = {
            id: string
            bookingDate: string
            amount: number
            currency: string
            counterparty: string | null
            description: string | null
            merchantKey: string
            categoryId: string | null
            categorySource: CategorySource | null
        }
        export type CategoryTotal = { categoryId: string | null; total: number }
        export type MerchantTotal = { merchantKey: string; label: string; total: number }
        export type MonthTotals = { month: string; moneyIn: number; moneyOut: number }
        export type MonthOverview = MonthTotals & {
            net: number
            spending: CategoryTotal[]
            income: CategoryTotal[]
            topMerchants: MerchantTotal[]
        }
        ```
    - `src/lib/money/category-colors.ts`: `CATEGORY_COLOR_KEYS = ['category-1', …, 'category-16'] as const`, `type CategoryColorKey`, `CATEGORY_COLOR_META: Record<CategoryColorKey, { chartColor: string; swatchClassName: string }>` with literal strings (`'var(--color-category-1)'`, `'bg-category-1'`) so Tailwind sees every class. `categoryColorKeySchema = z.enum(CATEGORY_COLOR_KEYS)`.

- [ ] **Step 1: Write the SQL files** exactly as the spec's Data model section describes (columns, checks, `UNIQUE (user_id, purpose)`, `UNIQUE (connection_id, external_id)`, unique index on `(user_id, lower(name))`, RLS policies mirroring `sql/payslips.sql`; `bank_transactions` gets select + update policies only). The seed file inserts, per user in `user_settings`, the 16 categories of `DEFAULT_CATEGORIES` (Task 7) in the same order and colors, then rewrites each `monthly_expenses` item: `category` removed, `categoryId` set to the id whose `legacy_key` equals the old value. Header comment on each file says it must run before the deploy.

- [ ] **Step 2: Write the failing test** `category-colors.test.ts`:
    - `it('has a meta entry for every palette key')`: `CATEGORY_COLOR_KEYS.length === 16` and every key has `chartColor === \`var(--color-${key})\`` and `swatchClassName === \`bg-${key}\``.

- [ ] **Step 3: Run** `pnpm test src/lib/money/__tests__/category-colors.test.ts`. Expected: FAIL (module missing).

- [ ] **Step 4: Implement the types, `DBTables` entries and `category-colors.ts`.** In `src/styles/globals.css` rename the 13 `--expense-*` tokens to `--category-1` … `--category-13` (light and dark, in the order Housing, Gym, Food, Transport, Car, Bills, Health, Leisure, Saving, Vacation, Investment, General, Other) and their `--color-*` mappings; add the light-theme value for the old gym token (missing today) and 3 new tokens `--category-14..16` in both themes. Keep the old `--color-expense-*` names as aliases until Task 10 removes their last users.

- [ ] **Step 5: Run** the test again. Expected: PASS. Run `pnpm typecheck`. Expected: no errors.

- [ ] **Step 6: Commit** `feat(money): add schema and shared types for money hub`.

---

### Task 2: Merchant key, rule matching and transaction mapping (pure)

**Files:**

- Create: `src/lib/money/merchant-key.ts`, `src/lib/money/pick-category.ts`, `src/_bff/modules/bank/helpers/map-transaction.helper.ts`
- Test: `src/lib/money/__tests__/merchant-key.test.ts`, `src/lib/money/__tests__/pick-category.test.ts`, `src/_bff/modules/bank/helpers/__tests__/map-transaction.helper.test.ts`

**Interfaces:**

- Produces:
    - `toMerchantKey(counterparty: string | null, description: string | null): string`
    - `MERCHANT_NOISE_TOKENS: readonly string[]` in `src/lib/money/merchant-key.ts` (start with `compra`, `pagamento`, `pag`, `mb way`, `mbway`, `trf`, `transf`, `lev`, `ref`, `pt`; refine from real data after the first sync)
    - `pickCategory(merchantKey: string, rules: Pick<CategoryRule, 'pattern' | 'categoryId'>[]): string | null`
    - `recomputeCategories(movements: Pick<Movement, 'id' | 'merchantKey' | 'categoryId' | 'categorySource'>[], rules: …): { id: string; categoryId: string | null; categorySource: CategorySource | null }[]`, returning only the movements whose category changes
    - `type EnableBankingTransaction` (zod-inferred from `transactionSchema`, declared in `map-transaction.helper.ts` by this task; Task 5's provider imports it). Fields: `entry_reference?`, `transaction_id?`, `transaction_amount { amount, currency }`, `credit_debit_indicator: 'CRDT' | 'DBIT'`, `status`, `booking_date`, `value_date?`, `creditor?.name`, `debtor?.name`, `remittance_information?: string[]`. Verify against the Enable Banking API reference before writing it
    - `toTransactionRow(raw: EnableBankingTransaction, ctx: { userId: string; connectionId: string; rules: CategoryRule[] }): NewTransactionRow | null` (`null` when `status !== 'BOOK'`), `type NewTransactionRow` = the insert columns of `bank_transactions`
    - `toExternalId(raw: EnableBankingTransaction): string`

- [ ] **Step 1: Write the failing tests.**
    - merchant-key: `toMerchantKey('CONTINENTE MODELO 1234', null) === 'continente modelo'`; accents stripped (`'Café Açoriano'` → `'cafe acoriano'`); falls back to description when counterparty is null or blank; `toMerchantKey(null, 'COMPRA 4521 PINGO DOCE LISBOA') === 'pingo doce lisboa'`; all-noise input `toMerchantKey('TRF 123456', null) === ''`.
    - pick-category: contains match; longest pattern wins (`'continente'` vs `'continente modelo'`); no match → `null`; **a rule with pattern `''` never matches** (`pickCategory('anything', [{ pattern: '', categoryId: 'x' }]) === null`).
    - recomputeCategories: `MANUAL` rows never returned; a `RULE` row whose rule was deleted becomes `{ categoryId: null, categorySource: null }`; an uncategorized row that now matches becomes `RULE`; unchanged rows not returned.
    - map-transaction: `DBIT` with amount `'12.50'` → `amount === -12.5`; `DBIT` with `'-12.50'` → `-12.5`; `CRDT` `'1000.00'` → `1000`; `PDNG` → `null`; counterparty is `creditor.name` for `DBIT` and `debtor.name` for `CRDT`; `description` = `remittance_information.join(' ')`; `external_id` prefers `entry_reference`, then `transaction_id`, then a stable 64-char hex hash (same input twice → same id); a matched rule sets `category_id` and `category_source: 'RULE'`.

- [ ] **Step 2: Run** the three test files. Expected: FAIL.

- [ ] **Step 3: Implement.** Normalization: `normalize('NFD')` + strip combining marks, lowercase, replace non-letters with spaces, drop noise tokens (whole words, multi-word tokens first), collapse whitespace. Hash: `createHash('sha256')` over `booking_date|amount|currency|counterparty|description`; log a `warn` (`prefix: 'syncCheckingTransactions'`) is done by the caller, not here.

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit** `feat(money): add merchant normalization, rule matching and transaction mapping`.

---

### Task 3: Monthly overview (pure)

**Files:**

- Create: `src/lib/money/month.ts`, `src/lib/money/month-overview.ts`
- Test: `src/lib/money/__tests__/month.test.ts`, `src/lib/money/__tests__/month-overview.test.ts`

**Interfaces:**

- Consumes: `Movement`, `Category`, `CategoryKind`, `MonthOverview`, `MonthTotals` (Task 1)
- Produces:
    - `toMonthKey(date: string): string` (`'2026-12-01'` → `'2026-12'`, string slice), `monthRange(month: string): { from: string; to: string }` (first and last day as `YYYY-MM-DD`), `shiftMonth(month: string, delta: number): string`, `currentMonthKey(now?: Date): string` (Europe/Lisbon)
    - `computeMonthOverview(month: string, movements: Movement[], categories: Category[]): MonthOverview`
    - `computeMonthlyTrend(months: string[], movements: Movement[], categories: Category[]): MonthTotals[]`
    - `TOP_MERCHANTS_LIMIT = 5`

- [ ] **Step 1: Write the failing tests** (`month-overview.test.ts`), with categories Food (EXPENSE), Salary (INCOME):
    - expense movement `-50` Food and refund `+10` Food → Food spending `40`, `moneyOut === 40`, `moneyIn === 0`.
    - `+1500` Salary → income Salary `1500`, `moneyIn === 1500`.
    - uncategorized `-20` → spending entry `{ categoryId: null, total: 20 }`; uncategorized `+30` → income entry `{ categoryId: null, total: 30 }`.
    - **movement with a `categoryId` not in `categories`** → treated as uncategorized by sign.
    - `net === moneyIn - moneyOut` and equals the sum of all amounts.
    - **movement booked `'2026-12-01'` counts in `'2026-12'`, one booked `'2026-11-30'` does not.**
    - spending and income sorted by total descending; topMerchants are money-out merchants only, at most 5, label = counterparty ?? description.
    - empty movements → all totals `0`, empty arrays, no `NaN`.
    - `computeMonthlyTrend(['2026-11', '2026-12'], …)` returns one entry per month in the given order, zeros for months without movements.
    - `month.test.ts`: `monthRange('2026-02')` → `{ from: '2026-02-01', to: '2026-02-28' }`; `shiftMonth('2026-01', -1) === '2025-12'`.

- [ ] **Step 2: Run** both files. Expected: FAIL.
- [ ] **Step 3: Implement** per the spec's Overview rules (bucket by category, expense total = minus the sum, income total = the sum, uncategorized split by sign).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): add monthly overview calculations`.

---

### Task 4: Bank purpose (config, connect flow, callback, get)

**Files:**

- Modify: `src/env/server.ts`, `src/_bff/modules/bank/helpers/enable-banking-config.helper.ts`, `bank.constants.ts`, `bank.repository.ts`, `start-bank-connection/*`, `get-bank-connection/*`, `bank-callback/bank-callback.service.ts`, `src/lib/constants/index.ts`
- Create: `src/_bff/modules/bank/bank.dto.ts`, `src/_bff/modules/bank/helpers/pick-account.helper.ts`
- Test: `helpers/__tests__/enable-banking-config.helper.test.ts` (extend), `helpers/__tests__/pick-account.helper.test.ts`

**Interfaces:**

- Produces:
    - Env: optional `ENABLE_BANKING_CHECKING_ASPSP_NAME`, `ENABLE_BANKING_CHECKING_ASPSP_COUNTRY`.
    - `getEnableBankingConfig(purpose: BankPurpose = BankPurpose.EmergencyFund): EnableBankingConfig | null`
    - `bankPurposeInputSchema = z.object({ purpose: z.enum(BankPurpose).default(BankPurpose.EmergencyFund) }).optional()` in `bank.dto.ts`; `bank.get` and `bank.startConnection` take it.
    - `getBankConnectionCacheTag(userId: string, purpose: BankPurpose)` → `getBankConnection:<userId>:<purpose>`; cache key parts include the purpose.
    - Repository: `getBankConnectionByUserIdFn(client, userId, purpose)`, `upsertPendingState(client, userId, { purpose, aspspName, aspspCountry, pendingState })` with `onConflict: 'user_id,purpose'`, `findConnectionByPendingState` also selects `purpose`; `ActiveBankConnection` gains `purpose`.
    - `pickAccount(accounts: { uid: string; cash_account_type?: string }[]): { uid: string } | null` (`CACC` first, else first). The session schema gains optional `cash_account_type`.
    - Route constants: `MONEY_ROUTE_PATH = '/portfolio/money'`, `MONEY_OVERVIEW_ROUTE_PATH`, `MONEY_MOVEMENTS_ROUTE_PATH`, `MONEY_EXPENSES_ROUTE_PATH`, `MONEY_EMERGENCY_FUND_ROUTE_PATH`, `MONEY_CATEGORIES_ROUTE_PATH`. `EMERGENCY_FUND_ROUTE_PATH` and `EXPENSES_ROUTE_PATH` keep their old values (Task 11 turns them into redirects).

- [ ] **Step 1: Write the failing tests.** Config: with only the emergency fund vars set, `getEnableBankingConfig(BankPurpose.Checking) === null` and the default call returns the emergency fund ASPSP; with checking vars set, the checking config has the checking ASPSP and the same `appId`. pick-account: `CACC` chosen over a first `SVGS`; no `CACC` → first; empty → `null`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The callback reads `connection.purpose` before calling `getEnableBankingConfig(purpose)`, uses `pickAccount` (warn log when `accounts.length > 1`), expires `getBankConnectionCacheTag(user.id, purpose)` and redirects to `MONEY_EMERGENCY_FUND_ROUTE_PATH` for `EMERGENCY_FUND` and `MONEY_OVERVIEW_ROUTE_PATH` for `CHECKING`, keeping the `bank=connected|error` param. On error the redirect target needs the purpose too: when the state row was not found, fall back to `MONEY_EMERGENCY_FUND_ROUTE_PATH`. Existing callers of `bank.get()` with no input stay unchanged.
- [ ] **Step 4: Run** the tests and `pnpm typecheck`. Expected: PASS, no errors.
- [ ] **Step 5: Commit** `feat(bank): support one connection per purpose`.

---

### Task 5: Checking movements sync (provider, helper, cron)

**Files:**

- Modify: `providers/enable-banking.provider.ts`, `helpers/sync-bank-balance.helper.ts`, `bank.repository.ts`, `bank.errors.ts` (none new expected), `error-codes.ts`, `external-sync-bank-balances.service.ts`, `bank-callback.service.ts`, `sql/invoke_sync_bank_balances.sql`
- Create: `helpers/sync-checking-transactions.helper.ts`, `helpers/transactions-date-from.helper.ts`
- Test: `__tests__/enable-banking.provider.test.ts` (extend), `helpers/__tests__/transactions-date-from.helper.test.ts`, `helpers/__tests__/sync-checking-transactions.helper.test.ts`

**Interfaces:**

- Consumes: `transactionSchema`, `toTransactionRow` (Task 2), `pickCategory` rules shape, `BankPurpose` (Task 1/4)
- Produces:
    - `getAccountTransactions(config, accountUid: string, dateFrom: string): Effect<EnableBankingTransaction[], EnableBankingError>` following `continuation_key` until absent (each page retried on `EnableBankingUnavailableError` only), new `ErrorCode.BANK_TRANSACTIONS_REQUEST`.
    - `getTransactionsDateFrom(latestBookingDate: string | null, today: string): string` (latest minus `TRANSACTIONS_SYNC_OVERLAP_DAYS = 7`, or today minus `TRANSACTIONS_HISTORY_DAYS = 730`), constants in `bank.constants.ts`.
    - Repository: `selectLatestBookingDate(client, connectionId)`, `selectUserRules(client, userId)` (uncached, service-role), `insertTransactions(client, rows: NewTransactionRow[])` using `.upsert(rows, { onConflict: 'connection_id,external_id', ignoreDuplicates: true })`, `markTransactionsSynced(client, connectionId)`, `selectActiveConnections(client, purpose: BankPurpose)` (adds `.eq('purpose', purpose)`).
    - `syncCheckingTransactions(client, config, connection: ActiveBankConnection): Effect<void, EnableBankingError | SbQueryError>`; `syncBankBalance` calls it after the balance when `connection.purpose === BankPurpose.Checking`, inside the same error handling (so 429 → `RATE_LIMITED`, consent → `EXPIRED`, other → `ERROR`).
    - Creates `src/_bff/modules/money/money.constants.ts` with `MOVEMENTS_CACHE_KEY = 'getMovements'` and `getMovementsCacheTag(userId)`; the cron and callback expire them. Task 6 extends this file. (Importing another module's constants is allowed; only controllers and repositories are off-limits.)
    - Cron body: `syncBankBalancesBodySchema = z.object({ purpose: z.enum(BankPurpose).default(BankPurpose.EmergencyFund) })`, parsed from `request.json()` with an empty or invalid body falling back to the default.

- [ ] **Step 1: Write the failing tests.**
    - provider: two pages (`continuation_key: 'k1'` then none) → returns both pages' transactions and the second request URL contains `continuation_key=k1` and `date_from=2026-10-01`; 429 → `EnableBankingRateLimitError`.
    - date-from: `getTransactionsDateFrom('2026-12-20', '2026-12-22') === '2026-12-13'`; `getTransactionsDateFrom(null, '2026-12-22') === '2024-12-22'`.
    - **sync helper with a mocked client: the insert is called with `{ onConflict: 'connection_id,external_id', ignoreDuplicates: true }`**, pending transactions are not inserted, and `markTransactionsSynced` runs after a successful insert. An empty page list inserts nothing and still marks synced.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The callback, for `CHECKING`, runs the balance + first movements sync (via `syncBankBalance`) and expires the movements tag. The cron service filters `selectActiveConnections(bd, purpose)` and expires `GET_BANK_CONNECTION_CACHE_KEY` plus, for `CHECKING`, `MOVEMENTS_CACHE_KEY`. In the SQL file, add `invoke_sync_bank_balances(purpose text DEFAULT NULL)` sending `jsonb_build_object('purpose', purpose)` when not null, and a second job `cron.schedule('sync-checking-account', '0 7,19 * * *', $$ SELECT public.invoke_sync_bank_balances('CHECKING'); $$)`; the existing job stays as is.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(bank): sync checking account movements`.

---

### Task 6: Overview and money module scaffolding (errors, codes, cache keys, router)

**Files:**

- Create: `src/_bff/modules/money/money.router.ts`, `money.errors.ts`, `money.dto.ts`, `money.repository.ts`
- Modify: `money.constants.ts` (from Task 5), `src/_bff/trpc/router.ts`, `src/_bff/modules/cache/cache.constants.ts`, `error-codes.ts`

**Interfaces:**

- Produces:
    - `MONEY_ROUTER` registered as `money` in `appRouter`.
    - Cache keys `GET_CATEGORIES_CACHE_KEY = 'getCategories'`, `GET_CATEGORY_RULES_CACHE_KEY = 'getCategoryRules'` (plus Task 5's `MOVEMENTS_CACHE_KEY`), per-user tag builders `getCategoriesCacheTag(userId)`, `getCategoryRulesCacheTag(userId)` (plus Task 5's `getMovementsCacheTag`), revalidate 4h for categories/rules and 12h for movements (cron expires them). Added to `CACHE_KEYS` with descriptions.
    - Errors: `CategoryNameTakenError`, `CategoryInUseError`, `CategoryNotFoundError`, `MovementNotFoundError`, `RulePatternEmptyError`, `RulePatternTakenError`, each with an `ErrorCode` (`MONEY_*`), plus `MONEY_DB_CLIENT`, `MONEY_GET_QUERY`, `MONEY_WRITE_QUERY`.
    - `money.dto.ts` schemas: `createCategorySchema { name: string trim 1..40, color: categoryColorKeySchema, kind: z.enum(CategoryKind) }`, `updateCategorySchema { id: uuid, name, color }`, `deleteCategorySchema { id }`, `monthInputSchema { month: /^\d{4}-(0[1-9]|1[0-2])$/ }`, `updateMovementCategorySchema { id, categoryId: uuid | null, createRule: boolean }`, `updateRuleSchema { id, pattern: string trim 1..80, categoryId }`, `deleteRuleSchema { id }`.

- [ ] **Step 1: Create the files** with the exports above (router empty except what Tasks 7 to 9 add) and register the router.
- [ ] **Step 2: Run** `pnpm typecheck`. Expected: no errors.
- [ ] **Step 3: Commit** `feat(money): scaffold money module`.

(Folded into later tasks if the executor prefers; it has no behavior of its own.)

---

### Task 7: Categories backend

**Files:**

- Create: `src/_bff/modules/money/get-categories/*`, `create-category/*`, `update-category/*`, `delete-category/*`, `helpers/ensure-default-categories.helper.ts`
- Modify: `money.constants.ts` (`DEFAULT_CATEGORIES`), `money.repository.ts`, `money.router.ts`
- Test: `src/_bff/modules/money/__tests__/money.constants.test.ts`

**Interfaces:**

- Produces:
    - `DEFAULT_CATEGORIES: { name: string; color: CategoryColorKey; kind: CategoryKind; legacyKey: string | null }[]`: the 13 current labels from `EXPENSE_CATEGORY_META` (Housing … Other, `category-1..13`, `EXPENSE`, legacy key = old enum value) plus `Salary` (`category-14`), `Refunds` (`category-15`), `Transfers in` (`category-16`), all `INCOME`, legacy key `null`. Same order and values as the SQL seed.
    - `money.getCategories` → `CategoryWithUsage[]` sorted by name (`pt-PT` collation); calls `ensureDefaultCategories(client, userId)` when the user has none. `plannedExpenseCount` comes from the user's `monthly_expenses` (read through the settings repository's read is not allowed across modules: read `user_settings.monthly_expenses` with a money repository query).
    - `money.createCategory` / `updateCategory` → `Category`; unique violation (Postgres `23505`) → `CategoryNameTakenError` (`CONFLICT`).
    - `money.deleteCategory` → fails `CategoryInUseError` (`CONFLICT`, `cause` lists planned expense names) when `plannedExpenseCount > 0`; otherwise deletes (FKs null the movements and cascade the rules) and expires categories, rules and movements tags.

- [ ] **Step 1: Write the failing test** `money.constants.test.ts`: 16 entries; names unique case-insensitively; exactly 3 `INCOME`; every `EXPENSE` entry has a non-null `legacyKey` and the 13 legacy keys equal the old enum's values (`'HOUSING'`, `'GYM'`, `'FOOD'`, `'TRANSPORT'`, `'CAR'`, `'BILLS'`, `'HEALTH'`, `'LEISURE'`, `'SAVING'`, `'VACATION_FUND'`, `'INVESTMENT'`, `'GENERAL_EXPENSES'`, `'OTHER'`).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the constants, repository functions and the four use cases (controller + service each). User-scoped queries use the publishable client (RLS); `ensureDefaultCategories` inserts with `onConflict` ignore so two concurrent first reads do not fail.
- [ ] **Step 4: Run** the test and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): categories CRUD`.

---

### Task 8: Movements and rules backend

**Files:**

- Create: `get-movements/*`, `update-movement-category/*`, `get-rules/*`, `update-rule/*`, `delete-rule/*`, `helpers/apply-rules.helper.ts`
- Modify: `money.repository.ts`, `money.router.ts`
- Test: `src/_bff/modules/money/helpers/__tests__/apply-rules.helper.test.ts`

**Interfaces:**

- Consumes: `recomputeCategories`, `toMerchantKey` (Task 2), `monthRange` (Task 3)
- Produces:
    - `money.getMovements({ month })` → `Movement[]` of the user's `CHECKING` connection between `monthRange(month)`, `booking_date` desc; cached per user and month.
    - `money.getMovementMonths()` → `string[]` of `YYYY-MM` with at least one movement, newest first (for the month select).
    - `money.updateMovementCategory({ id, categoryId, createRule })` → `{ updatedOthers: number }`. Sets `category_source: 'MANUAL'` (or `null` with `categoryId: null`). With `createRule`, fails `RulePatternEmptyError` (`BAD_REQUEST`) when the movement's `merchant_key` is `''`, else upserts `{ pattern: merchant_key, categoryId }` on `(user_id, pattern)` and runs `applyRules`.
    - `money.getRules()` → `CategoryRule[]`; `updateRule` (pattern re-normalized with `toMerchantKey(pattern, null)`, empty → `RulePatternEmptyError`) and `deleteRule`, both followed by `applyRules`. Both return `{ updated: number }`.
    - `applyRules(client, userId): Effect<number, SbQueryError>`: loads the user's movements (`id, merchant_key, category_id, category_source`) and rules, calls `recomputeCategories`, writes only changed rows (one `update` per distinct `(categoryId, categorySource)` group with `.in('id', ids)`), returns the count. Expires movements and rules tags.

- [ ] **Step 1: Write the failing test** for `applyRules` with a mocked client: changed rows grouped into one update per target category; zero changes → no update calls and returns `0`; **a movement whose `merchant_key` is `''` stays uncategorized even with rules present**.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the helper and the five use cases. Error maps: `MovementNotFoundError` / `CategoryNotFoundError` → `NOT_FOUND`, `RulePatternEmptyError` → `BAD_REQUEST`, unique pattern clash (`23505`) on `updateRule` → `RulePatternTakenError` (`CONFLICT`).
- [ ] **Step 4: Run** the test and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): movements categorization and rules`.

---

### Task 9: Overview backend

**Files:**

- Create: `get-overview/get-overview.controller.ts`, `get-overview/get-overview.service.ts`
- Modify: `money.repository.ts`, `money.router.ts`

**Interfaces:**

- Consumes: `computeMonthOverview`, `computeMonthlyTrend`, `shiftMonth` (Task 3), categories read (Task 7)
- Produces: `money.getOverview({ month })` → `{ overview: MonthOverview; trend: MonthTotals[]; categories: Category[] }`, trend = the 6 months ending at `month` (`OVERVIEW_TREND_MONTHS = 6`). One movements query spanning those 6 months.

- [ ] **Step 1: Implement** (logic is covered by Task 3's tests; the service only queries and calls them).
- [ ] **Step 2: Run** `pnpm typecheck`. Expected: no errors.
- [ ] **Step 3: Commit** `feat(money): overview endpoint`.

---

### Task 10: Planned expenses use DB categories

**Files:**

- Modify: `src/types/Expense.ts`, `src/_bff/modules/settings/settings.dto.ts`, `add-expense/add-expense.service.ts` (+ controller error map), `src/modules/expenses/*` (card, sankey, list, summary, add drawer and their helpers/constants), `src/styles/globals.css`
- Test: `src/modules/expenses/__tests__/expenses.helpers.test.ts` (update)

**Interfaces:**

- Consumes: `Category`, `CATEGORY_COLOR_META` (Task 1), `money.getCategories` (Task 7)
- Produces: `Expense = { id; name; amountEur; categoryId: string }`; `addExpenseSchema.category` → `categoryId: z.uuid()`; `addExpense` fails `ExpenseCategoryInvalidError` (`BAD_REQUEST`, new in `settings.errors.ts`) when the category does not exist or is not `EXPENSE` (read through a settings repository query on `expense_categories`, not the money repository). `ExpensesCard` takes `categories: Category[]`.

- [ ] **Step 1: Update the failing tests** in `expenses.helpers.test.ts` to build the Sankey from `categoryId` + a categories list, and add **`it('groups an expense with an unknown categoryId under Uncategorized')`**.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Remove `ExpenseCategory`, `EXPENSE_CATEGORY_META` and the `--color-expense-*` aliases once unused. The add-expense drawer's category select lists only `EXPENSE` categories with their swatch.
- [ ] **Step 4: Run** the test and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(expenses): read categories from the database`.

---

### Task 11: Money page shell, redirects and moved tabs

**Files:**

- Create: `src/app/portfolio/money/layout.tsx`, `page.tsx`, `expenses/page.tsx`, `emergency-fund/page.tsx`, `src/modules/money/money-tabs/index.tsx` (+ `.constants.ts`)
- Modify: `src/app/portfolio/expenses/page.tsx`, `src/app/portfolio/emergency-fund/page.tsx` (→ `redirect()`), `src/lib/constants/index.ts`, `src/components/app-sidebar/app-sidebar.constants.ts`, `src/modules/dashboard/goals-card.tsx`, `src/modules/dashboard/dashboard-highlights-skeleton.tsx`, `src/lib/core/searchParams.ts`, `PageHeading` source (so the Money layout gets its title)
- Test: `src/modules/money/money-tabs/__tests__/money-tabs.helpers.test.ts`

**Interfaces:**

- Produces:
    - `MONEY_TABS: { title: string; href: string }[]` (Overview, Movements, Expenses, Emergency Fund, Categories) and `getActiveMoneyTab(pathname: string): string` (href of the tab whose path prefixes `pathname`, Overview as fallback).
    - `money_month` parser: `parseAsString` validated as `YYYY-MM`, default `currentMonthKey()`, in `paramsParsers` (server reads) with the URL key in `paramsUrlKeys`.
    - `money_movement_id` (`parseAsString`) and `movements_category`, `movements_direction` (`'all' | 'in' | 'out'`), `movements_search` client-only parsers.
    - Sidebar: one "Money" entry (`WalletIcon`, `MONEY_ROUTE_PATH`) replaces Expenses and Emergency Fund. `EMERGENCY_FUND_ROUTE_PATH` now equals `MONEY_EMERGENCY_FUND_ROUTE_PATH` for every remaining link (Goals card, skeleton).

- [ ] **Step 1: Write the failing test**: `getActiveMoneyTab('/portfolio/money/movements')` → movements href; `'/portfolio/money'` → overview href.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The layout renders `MoneyTabs` (client component, `usePathname`, links styled as Base UI tabs) above `children`. Expenses and Emergency Fund tab pages are the current page bodies moved as is (Expenses also fetches `money.getCategories()`). `/portfolio/money` redirects to Overview. Overview, Movements and Categories pages exist as placeholders until Tasks 12 to 14.
- [ ] **Step 4: Run** the test and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): money page with tabs, move expenses and emergency fund`.

---

### Task 12: Categories tab

**Files:**

- Create: `src/app/portfolio/money/categories/page.tsx`, `src/modules/money/categories/` (`categories-list.tsx`, `category-drawer/` form drawer, `delete-category-dialog.tsx`, `rules-list.tsx`, `rule-drawer/`, plus `.helpers.ts` / `.constants.ts` siblings)
- Test: `src/modules/money/categories/__tests__/categories.helpers.test.ts`

**Interfaces:**

- Consumes: `money.getCategories`, `createCategory`, `updateCategory`, `deleteCategory`, `getRules`, `updateRule`, `deleteRule`, `CATEGORY_COLOR_META`
- Produces: `buildDeleteMessage(category: CategoryWithUsage): { blocked: boolean; text: string }`

- [ ] **Step 1: Write the failing test** for `buildDeleteMessage`: `plannedExpenseCount: 2` → `blocked: true`, text mentions it is used by 2 planned expenses; `movementCount: 12, plannedExpenseCount: 0` → `blocked: false`, text says 12 movements become Uncategorized and its rules are removed; zero usage → plain confirmation.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Two sections: Categories (grouped Expense / Income, swatch, name, movement count, Edit, Delete) and Rules (pattern → category chip, Edit, Delete). Category drawer uses `DrawerFormLayout` with name, kind (create only) and a palette swatch grid. Conflict errors show inline on the name/pattern field. `router.refresh()` after each mutation.
- [ ] **Step 4: Run** the test and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): categories tab`.

---

### Task 13: Movements tab

**Files:**

- Create: `src/app/portfolio/money/movements/page.tsx`, `src/modules/money/movements/` (`movements-list.tsx`, `movements-filters.tsx`, `movement-drawer/`, `month-picker/` shared with Overview, plus helpers/constants)
- Test: `src/modules/money/movements/__tests__/movements.helpers.test.ts`

**Interfaces:**

- Consumes: `money.getMovements`, `getMovementMonths`, `getCategories`, `updateMovementCategory`, the Task 11 parsers
- Produces: `filterMovements(movements: Movement[], filters: { categoryId: string | 'all' | 'none'; direction: 'all' | 'in' | 'out'; search: string }): Movement[]`, `groupByDay(movements: Movement[]): { date: string; movements: Movement[] }[]`, `MonthPicker` (`{ months: string[]; value: string }` props, previous/next arrows + select, writes `money_month`).

- [ ] **Step 1: Write the failing tests**: `filterMovements` with `'none'` returns only uncategorized; `direction: 'in'` keeps positive amounts; search matches counterparty or description case- and accent-insensitively; `groupByDay` keeps newest day first.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Row: day header, merchant label, category chip or "Uncategorized", signed amount (`text-success` when positive). The drawer (`money_movement_id`) shows date, merchant, description, amount, a category select (both kinds, grouped) and the checkbox "Always use this category for <merchantKey>" (default on when the movement was uncategorized, hidden when `merchantKey` is empty). After save, a toast says "Applied to N other movements" when `updatedOthers > 0`. Checking account not connected → the connect empty state from Task 14's shared component.
- [ ] **Step 4: Run** the test and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): movements tab`.

---

### Task 14: Overview tab

**Files:**

- Create: `src/app/portfolio/money/overview/page.tsx`, `src/modules/money/overview/` (`overview-kpis.tsx`, `where-it-went-chart.tsx`, `where-it-came-from.tsx`, `top-merchants.tsx`, `in-out-trend-chart.tsx`, `checking-account-state.tsx`, plus helpers/constants)
- Test: `src/modules/money/overview/__tests__/overview.helpers.test.ts`

**Interfaces:**

- Consumes: `money.getOverview`, `getMovementMonths`, `bank.get({ purpose: 'CHECKING' })`, `MonthPicker`, `CATEGORY_COLOR_META`, the Emergency Fund card's state helpers (reuse, do not copy: move shared ones to `src/lib/` if both modules need them)
- Produces: `toChartSlices(totals: CategoryTotal[], categories: Category[]): { name: string; value: number; color: string }[]` (unknown or null category → "Uncategorized" with `CATEGORY_COLOR_META['category-13'].chartColor`, the Other color); `CheckingAccountState` handling Not configured, Not connected (Connect button calling `bank.startConnection({ purpose: 'CHECKING' })`), Expired (Reconnect) and Daily limit reached (badge, data still shown).

- [ ] **Step 1: Write the failing tests** for `toChartSlices`: names and colors resolved from categories; `null` and unknown ids merge into one "Uncategorized" slice; zero totals dropped.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the layout from the spec's Overview sketch: KPI row (Money in, Money out, Net, Checking balance with update time), Where it went (Recharts donut + legend with amount and %), Where it came from (list), Top merchants (5 rows), Money in vs money out (6-month bar chart, `chart-*` tokens). All amounts respect `hide_prices`.
- [ ] **Step 4: Run** the test and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): overview tab`.

---

### Task 15: Docs and full verification

**Files:**

- Modify: `CLAUDE.md` (Supabase tables, Bank balance section for purposes and the checking cron, new Money module and page, URL state entries, Expenses section now pointing at DB categories), `.env.example` if present

- [ ] **Step 1: Update `CLAUDE.md`** with the facts above (no em-dashes).
- [ ] **Step 2: Run** `pnpm fmt`, then `pnpm check`. Expected: lint, typecheck and all tests pass.
- [ ] **Step 3: Run** `pnpm knip`. Expected: no unused exports or files (the removed `ExpenseCategory` leftovers are gone).
- [ ] **Step 4: Commit** `docs: document money hub and checking account`.
- [ ] **Step 5: Deploy checklist for the user** (not code): run the SQL files in this order in Supabase (`bank_connections_purpose`, `expense_categories`, `category_rules`, `bank_transactions`, `expense_categories_seed`, then the updated `invoke_sync_bank_balances`), set `ENABLE_BANKING_CHECKING_ASPSP_NAME` / `_COUNTRY` in Vercel, deploy, connect the checking account from the Overview tab, then check the merchant noise list against real movements.
