# Planning Savings Projection Design

## Intent and why

The Planning page should help plan an house purchase from available savings. It must not use an assumed investment return.

## Goals

- Default the projection base to the Emergency Fund bank balance.
- Let users add the portfolio invested amount and current portfolio value independently.
- Keep all selected base amounts cumulative.
- Compare monthly savings of 1000, 1250, 1500, 1800 and 2000 EUR.
- Project for today and at 12 and 24 months with no investment growth.

## Non-goals

- No 8% or other annual return assumption.
- No changes to Emergency Fund data or portfolio calculations.
- No persistence across page visits.

## Approved design

The Planning card will show three toggle buttons: Emergency Fund, Invested and Portfolio value.

Emergency Fund is active by default. Invested and Portfolio value are independent additions. Toggling them combines their values with the Emergency Fund. When Emergency Fund is inactive, its value is excluded.

Emergency Fund uses `BankBalanceSummary.balance`. Invested uses `computePortfolioTotals(holdings).totalInvested`. Portfolio value uses `computePortfolioTotals(holdings).currentValue`.

Each scenario calculates `baseValue + monthlyContribution * offset`, where `offset` is the elapsed month count. This is a linear savings projection with no growth.

If the Emergency Fund is unavailable or not configured, it contributes 0 EUR and the button remains available with a clear unavailable state.

## Constraints

- Use existing theme tokens and the Button component.
- Use named `type Props` for React components.
- Use the `@/` alias for imports.
- Use English inside TypeScript files.
- Remove the fixed 8% rate and its chart label.
