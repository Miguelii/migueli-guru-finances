# Copy AI analysis prompt — design

## Intent

In the Portfolio overview drawer, a button copies a ready-to-paste prompt for any AI
(ChatGPT, Claude, …). It holds every position plus the emergency fund, so the AI can
return a full portfolio analysis: sector/geography/asset concentration, risk,
performance, and whether the emergency fund is adequate. The prompt states that the
user is an **aggressive investor**, so the advice is framed for that risk profile.

## Goals / non-goals

- Goal: one click → full prompt in the clipboard, with clear feedback that it was copied.
- Goal: the prompt is self-contained: instructions, investor profile, positions, cash.
- Non-goal: calling an AI from the app, or storing/sending data anywhere.
- Non-goal: sector data in the app. Holdings have no sector field; the AI infers
  sectors from the tickers, and the prompt tells it to.
- Anti-goal: leaking data the user hid. The copy happens only on an explicit click.

## Approaches

- **A. Layout passes the data to the header (picked).** `src/app/portfolio/layout.tsx`
  also fetches `trpc.bank.get()` and `trpc.settings.get()` (already cached for the
  dashboard) in parallel with `getPortfolioData()`. It passes them through `AppHeader` →
  `PortfolioExport` → `PortfolioExportSheet`. The prompt is built on the client by a pure helper.
  Picked because it follows the existing pattern, adds no endpoint, and the copy is instant.
- B. The drawer fetches bank and settings via tRPC when it opens. No cost on other
  pages, but the drawer needs a loading state.
- C. A tRPC procedure returns the finished prompt. Single source, but more backend
  for a UI-only feature.

## Design

- New pure helper `createAiAnalysisPrompt({ holdings, bankBalance, emergencyFundGoalEur })`
  in `portfolio-export.helpers.ts` (or its own `ai-prompt.helpers.ts` in the same module).
  It has unit tests in `__tests__`.
- Prompt content, in order:
    1. Role and task: a full analysis of the portfolio, covering diversification,
       over-exposure to sectors / geographies / asset classes / single positions, risk,
       performance (unrealised and realised G/L), the emergency fund, and concrete suggestions.
    2. Investor profile: aggressive investor, long horizon, accepts high volatility.
       Do not recommend de-risking just for its own sake.
    3. Context: today's date, base currency EUR, values in EUR at current rates.
    4. Positions grouped by asset type, **all types** (Crypto, ETF, Stock, Cambio). Per
       position: symbol, quantity, average cost (native currency), invested €, current
       value €, unrealised G/L € and %, realised G/L €, weight by current value.
    5. Totals: invested, current value, total G/L.
    6. Emergency fund: bank balance, the goal, and % of the goal. If the bank isn't
       configured, the load failed, or there is no goal, say so plainly so the AI doesn't
       treat it as zero.
- UI: a "Copy AI prompt" button in the drawer footer, next to "Download TXT". It uses
  `navigator.clipboard.writeText`. The icon/label changes to "Copied" for ~2s, and
  failures get an error message.
- The existing preview and TXT download stay unchanged.

## Calls made by Claude (correct if wrong)

- The prompt is written in **English** and asks for the answer in European Portuguese (pt-PT). Numbers keep the app's pt-PT format; the prompt says so. Dates are ISO (YYYY-MM-DD).
- Cambio (FX) positions are included, labelled as currency holdings.
- Weights use current value (the existing TXT uses invested). The prompt includes both
  invested and current value, so the AI has both.
- The prompt ignores `hide_prices`: it always copies real values, because masked
  values are useless to an AI.

## Left to the builder

Exact wording of the instructions, number formatting (reuse `formaters`), and the
feedback mechanism (toast if the app has one, otherwise an inline label swap).
