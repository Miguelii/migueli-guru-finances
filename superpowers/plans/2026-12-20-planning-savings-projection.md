# Planning Savings Projection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the Planning projection into a cumulative savings planner using Emergency Fund, invested and current portfolio value.

**Architecture:** Keep portfolio aggregation on the server, pass the bank balance to a client Planning card, and derive selected base amounts inside the card. Update the pure projection helpers to use linear additions and no return assumption.

**Tech Stack:** Next.js, React, TypeScript, nuqs, Recharts, Vitest

**Spec:** `.superpowers/specs/2026-12-20-planning-savings-design.md`

## Global Constraints

- Use always pnpm.
- Use English for code identifiers and comments.
- Use `@/` imports within `src/`.
- Use named `type Props` for components.
- Use theme tokens instead of raw CSS values.
- No em-dashes in code, UI copy or docs.

## Review Focus

- Emergency Fund unavailable: it contributes 0 and displays an unavailable state. Test `getEmergencyFundBase`.
- Toggles are cumulative: Emergency Fund plus invested plus portfolio value. Test `getProjectionBase`.
- Zero return: 1000 EUR per month for 12 months is base plus 12000. Test `buildProjection`.
- 2000 EUR scenario: it is present and 24 months add 48000. Test `buildScenarios`.
- Selected total changes every toggle: charts and milestone values update without stale state. Test card behavior or a pure state helper.

---

### Task 1: Add Savings Projection Helpers

**Files:**

- Modify: `src/modules/planning/planning-card.helpers.ts`
- Modify: `src/modules/planning/planning-card.constants.ts`
- Modify: `src/modules/planning/__tests__/planning-card.helpers.test.ts`

**Interfaces:**

- Consumes: `buildProjection(input)` and `buildScenarios(input, scenarios?)`.
- Produces: `ProjectionInput` with `startValueEur`, `monthlyContributionEur`, `months`, `now?`; no `startInvestedEur` or `annualRate`.
- Produces: the existing `Scenario`, `Milestone`, and `ProjectionPoint` types.

- [ ] **Step 1: Replace the annual-return projection tests with linear savings tests**

Update `src/modules/planning/__tests__/planning-card.helpers.test.ts` so it tests:

- a base of 10000 plus 1000 monthly for 12 and 24 months equals 22000 and 34000;
- investedEur remains base plus contributions, such as 10000 to 22000 and 34000;
- `buildScenarios` returns [1000, 1250, 1500, 1800, 2000];
- 2000 monthly reaches base plus 48000 at 24 months;
- differences between scenarios equal 250, 500, 800 and 1000 times elapsed months.

- [ ] **Step 2: Run the helper tests and verify they fail**

Run: `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm test src/modules/planning/__tests__/planning-card.helpers.test.ts`

Expected: FAIL because the old helper still expects `startInvestedEur` and `annualRate`.

- [ ] **Step 3: Implement linear projections**

In `src/modules/planning/planning-card.helpers.ts`, make `buildProjection` add `monthlyContributionEur * offset` to `startValueEur` and set `investedEur` to the same value. Remove monthly compounding and all return arguments.

In `src/modules/planning/planning-card.constants.ts`, add 2000 EUR to `SCENARIOS` and remove `PROJECTION_ANNUAL_RATE`.

- [ ] **Step 4: Run the helper tests and verify they pass**

Run: `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm test src/modules/planning/__tests__/planning-card.helpers.test.ts`

Expected: PASS.

### Task 2: Add Cumulative Base Toggles

**Files:**

- Modify: `src/app/portfolio/planning/page.tsx`
- Modify: `src/modules/planning/planning-card.tsx`

**Interfaces:**

- `PlanningPage` consumes `trpc.bank.get()` and passes `bankBalance` to `PlanningCard`.
- `PlanningCard` consumes `holdings`, `transactions`, `hidePrices`, and `bankBalance: BankBalanceSummary`.
- `PlanningCard` exposes three independent active states: Emergency Fund, Invested and Portfolio value.

- [ ] **Step 1: Add a failing card behavior test**

Add or extend a nearby Planning test if a reusable base helper is extracted. The test must assert that selecting Emergency Fund, Invested and Portfolio value sums all three values and that unavailable Emergency Fund contributes 0.

- [ ] **Step 2: Run the test and verify it fails**

Run: `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm test src/modules/planning`

Expected: FAIL until the base helper is implemented.

- [ ] **Step 3: Implement the bank and portfolio base controls**

In `src/app/portfolio/planning/page.tsx`, fetch `trpc.bank.get()` alongside portfolio data and pass `bankBalance`.

Make `PlanningCard` a client component with React state for three independent toggles. Emergency Fund is active initially. Its available value is `bankBalance.balance ?? 0`; if unavailable, contribute 0 and disable the button.

Invested is `computePortfolioTotals(holdings).totalInvested`. Portfolio value is `computePortfolioTotals(holdings).currentValue`. Base value is the sum of every active source.

Place the three buttons above the Projection summary and use `aria-pressed` for state. Remove the 8% badge and any portfolio unrealized/Gain stat. Replace the summary copy with a zero-return savings description.

Call `buildScenarios({ startValueEur: baseValue, months: PROJECTION_MONTHS, now? })`.

- [ ] **Step 4: Run Planning tests and typecheck**

Run:

- `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm test src/modules/planning`
- `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm typecheck`

Expected: PASS.

### Task 3: Update Projection Copy and Verify

**Files:**

- Modify: `src/modules/planning/planning-card.tsx`
- Modify: `src/modules/planning/projection-chart.helpers.ts`
- Modify: `src/modules/planning/__tests__/projection-chart.helpers.test.ts`

- [ ] **Step 1: Update chart tests for the savings-only values**

Update projection chart tests so the chart summary describes cumulative savings rather than portfolio growth and returns the selected base correctly.

- [ ] **Step 2: Run the chart tests and verify they fail**

Run: `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm test src/modules/planning/__tests__/projection-chart.helpers.test.ts`

Expected: FAIL if old copy or assumptions remain.

- [ ] **Step 3: Update chart labels and copy**

Keep the chart month-by-month behavior. Remove any fixed-rate copy or return assumptions. The card can show the selected base, monthly contribution list and milestones.

- [ ] **Step 4: Run the final focused checks**

Run:

- `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm test src/modules/planning`
- `PATH=/Users/miguel/.nvm/versions/node/v22.18.0/bin:$PATH pnpm knip`

Expected: PASS.
