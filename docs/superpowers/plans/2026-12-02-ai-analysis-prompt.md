# Copy AI Analysis Prompt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Copy AI prompt" button in the Portfolio overview drawer copies a self-contained Portuguese prompt (all positions + emergency fund + aggressive-investor profile) to the clipboard.

**Architecture:** A pure helper builds the prompt string from `holdings`, `bankBalance` and `emergencyFundGoalEur`. The `/portfolio` layout fetches bank + settings via the tRPC server caller and passes them down `AppHeader` → `PortfolioExport` → `PortfolioExportSheet`, which copies the string with `navigator.clipboard.writeText` and confirms with a `sonner` toast.

**Tech Stack:** Next.js App Router, tRPC server caller, React client components, Vitest (via `vp test`), sonner.

**Spec:** `docs/superpowers/specs/2026-12-02-ai-analysis-prompt-design.md`

## Global Constraints

- Prompt is written in Portuguese (pt-PT) and asks the AI to answer in Portuguese.
- Prompt states the user is an aggressive investor, long horizon, accepts high volatility; the AI must not recommend de-risking just for its own sake.
- All ticker types are included (Crypto, ETF, Stock, Cambio); holdings with `tickerType === undefined` go under "Outros".
- Weights use current value (EUR); invested and current value are both listed.
- `hide_prices` is ignored — the prompt always carries real values.
- Use `@/` imports only; `import type` for types; run `pnpm fmt` before committing. The pre-commit hook runs fmt → check → knip; it must pass.
- The existing preview and "Download TXT" behaviour stay unchanged.

## Review Focus

- No holdings at all → prompt still builds, positions section says "Sem posições", no `NaN`/`Infinity`.
- Total current value 0 (everything at zero) → weights show 0,0%, not `NaN%`.
- Bank connected but `balance === null` → says the balance is unknown, never "0 €".
- Bank not configured / `loadFailed` / no goal → explicit sentence so the AI does not read it as zero.
- Clipboard write rejected (insecure context, permission) → error toast, no unhandled rejection.

---

### Task 1: Prompt builder helper

**Files:**

- Create: `src/modules/portfolio-export/ai-prompt.helpers.ts`
- Create: `src/modules/portfolio-export/ai-prompt.constants.ts` (static instruction/profile copy, type labels)
- Test: `src/modules/portfolio-export/__tests__/ai-prompt.helpers.test.ts`

**Interfaces:**

- Produces:
    ```ts
    export type AiPromptInput = {
        holdings: HoldingSummary[]
        bankBalance: BankBalanceSummary
        emergencyFundGoalEur: UserSettings['emergencyFundGoalEur']
        now?: Date // defaults to new Date(); injected in tests
    }
    export function createAiAnalysisPrompt(input: AiPromptInput): string
    ```

Prompt structure (order fixed; headings exact, they are asserted):

1. Instructions paragraph: full analysis covering diversification; over-exposure to sectors, geographies, asset classes and single positions (infer sector/geography from the ticker); risk; performance (unrealised and realised G/L); emergency fund adequacy; concrete suggestions. Answer in Portuguese.
2. `## Perfil do investidor` — line containing `investidor agressivo`, long horizon, accepts volatility, don't de-risk for its own sake.
3. `## Contexto` — `Data: <dd/mm/yyyy>` from `now`, `Moeda base: EUR`.
4. `## Posições` — one `### <TYPE>` subsection per non-empty type in order Crypto, ETF, Stock, Cambio, Outros. One line per holding: symbol, quantity (`formatQuantity(q, 10)`), average cost (`formatCurrency(avg, holding.currency, 5)`), invested €, current value €, unrealised G/L € and %, realised G/L €, weight (`x,y%` pt-PT, 1 decimal, by `current_value_eur`). If no holdings: `Sem posições.`
5. `## Totais` — invested, current value, total G/L (sum of `total_gl_eur`) in EUR.
6. `## Fundo de emergência` — one of:
    - not configured → `Conta bancária não configurada.`
    - `loadFailed` → `Saldo indisponível (erro ao carregar).`
    - `balance === null` → `Saldo desconhecido.`
    - otherwise `Saldo: <formatted in toDisplayCurrency(bankBalance.currency), as goals-card.tsx does>`
    - then goal: `Meta: <€>` + `Progresso: <x,y%>` of goal, or `Sem meta definida.` when goal is null. Progress is only printed when both balance and goal are known.

- [ ] **Step 1: Write failing tests** (reuse the `makeHolding` factory pattern from `__tests__/portfolio-export.test.ts`; build a `makeBank(overrides)` with `isConfigured: true, loadFailed: false, isConnected: true, balance: 5000, currency: 'EUR'`, rest null; `now = new Date('2026-12-02T12:00:00Z')`)
    - `includes the aggressive investor profile` → contains `## Perfil do investidor` and `investidor agressivo`
    - `groups all ticker types including Cambio and Outros` → contains `### CRYPTO`, `### CAMBIO`, `### Outros` in that order; ETF section absent when no ETF holdings
    - `lists invested, current value and weight per holding` → for two holdings with current_value_eur 300 and 100, lines contain `75,0%` and `25,0%`
    - `handles no holdings` → contains `Sem posições.`; no `NaN`, no `Infinity`
    - `shows 0,0% weights when total current value is zero` → no `NaN`
    - `emergency fund with balance and goal` → balance 5000, goal 10000 → contains `Meta:` and `50,0%`
    - `emergency fund not configured` / `load failed` / `balance null` / `no goal` → the four exact sentences above; none prints `Progresso`
    - `prints the date from now` → contains `Data: 02/12/2026`
- [ ] **Step 2: Run** `pnpm test src/modules/portfolio-export/__tests__/ai-prompt.helpers.test.ts` — expect FAIL (module not found).
- [ ] **Step 3: Implement** `createAiAnalysisPrompt` and the constants. Reuse `formatCurrency`/`formatQuantity` from `@/lib/portfolio/formaters`; pt-PT 1-decimal percentage like `formatExportPercentage` in `portfolio-export.helpers.ts` (export and reuse it rather than duplicating).
- [ ] **Step 4: Run** the same test command — expect PASS. Also `pnpm test src/modules/portfolio-export` to confirm the existing overview tests still pass.
- [ ] **Step 5: Commit**
    ```bash
    pnpm fmt
    git add src/modules/portfolio-export docs/superpowers
    git commit -m "feat: build AI analysis prompt from holdings and emergency fund"
    ```

### Task 2: Wire data and the copy button

**Files:**

- Modify: `src/app/portfolio/layout.tsx` (fetch bank + settings)
- Modify: `src/components/app-header/app-header.tsx` (new props, pass through)
- Modify: `src/modules/portfolio-export/portfolio-export.tsx` (new props, pass to lazy sheet)
- Modify: `src/modules/portfolio-export/portfolio-export-sheet.tsx` (copy button)

**Interfaces:**

- Consumes: `createAiAnalysisPrompt(input: AiPromptInput): string` from Task 1.
- Produces: `AppHeader`, `PortfolioExport` and `PortfolioExportSheet` props each gain `bankBalance: BankBalanceSummary` and `emergencyFundGoalEur: UserSettings['emergencyFundGoalEur']`.

- [ ] **Step 1: Layout** — replace the lone `await getPortfolioData()` with `Promise.all([getPortfolioData(), trpc.bank.get(), trpc.settings.get()])` where `const trpc = await createCaller()` (`@/_bff/trpc/caller`), same as `src/app/portfolio/(dashboard)/page.tsx`. Pass `bankBalance` and `settings.emergencyFundGoalEur` to `<AppHeader>`.
- [ ] **Step 2: Thread props** through `AppHeader` → `PortfolioExport` → `LazyPortfolioExportSheet`.
- [ ] **Step 3: Copy button** in `DrawerFooter`, before "Download TXT": `variant="outline"`, same sizing classes as the download button, icon `CopyIcon` (lucide), label `Copy AI prompt`. On click, build the prompt on demand (not on every render), `await navigator.clipboard.writeText(prompt)` inside try/catch: success → `toast.success('AI prompt copied')`, failure → `toast.error('Could not copy the prompt')`. Footer becomes a row on `sm+` (`sm:flex-row`) so both buttons fit.
- [ ] **Step 4: Verify** `pnpm check` (lint + typecheck + test) passes and `pnpm knip` reports nothing new.
- [ ] **Step 5: Manual check** — `pnpm dev`, open `/portfolio`, open Overview, click "Copy AI prompt", paste into a text editor: positions, Cambio, totals, emergency fund and the aggressive-investor note are present; the toast shows. Repeat with "hide prices" on: values are still real.
- [ ] **Step 6: Commit**
    ```bash
    pnpm fmt
    git add src/app/portfolio/layout.tsx src/components/app-header/app-header.tsx src/modules/portfolio-export
    git commit -m "feat: copy AI analysis prompt from the overview drawer"
    ```
