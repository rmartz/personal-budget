---
type: Reference
title: Cadences and smoothed funding (src/lib/schedule)
description: How a Bill's or Budget's cadence turns into due days, and how its monthly funding is smoothed — the steady amount, the catch-up spread, the horizon, the cap and the prorated "Already set aside" default — in the pure src/lib/schedule module.
resource: src/lib/schedule/
tags: [bills, budgets, cadence, funding, ledgers, schedule]
---

# Cadences and smoothed funding

`src/lib/schedule/` is pure calendar arithmetic with no stored data or clock. It works out when a
cadence falls due and how much a record collects each calendar month. Bills, and Budgets that
have a cadence, use it (#1291). Its full design, with the owner's decisions, is in
[#1291's design comment](https://github.com/rmartz/personal-budget/issues/1291#issuecomment-8167845737),
sections 1a, 3 and 4a.

## Cadence

`Cadence` is a union keyed on `unit`. `assertValidCadence` rejects a stored shape no schedule
can follow: an unknown unit, an anchor that isn't a real day, an `every` below 1 or not whole,
and, twice a month, an `every` other than 1 or a second day that isn't a different day.

- **`week`:** every `every` weeks from `anchorOn`.
- **`month`:** every `every` months from `anchorOn`'s month, on its day of the month. In a
  shorter month the day moves to the last day: the 31st becomes the 30th, or the 28th or 29th
  in February.
- **`twiceMonthly`:** the anchor's day and `secondDay`, every month, both moved in the same
  way. `every` is always 1. When the two days land on the same month end (the 30th and 31st in
  February), they are one due day, because a payment's key is its due day.

A period belongs to the month of the day it starts (`periodsStartingIn`). `nextDueDay` and
`monthsLeftUntilDue` look forward from a day or a month.

## Funding, in whole cents

- **Steady amount S** (`steadyMonthlyCents`): the period amount × periods a year ÷ 12, rounded
  up to the cent. That is × 20871/4800 weekly (365.2425 days ÷ 7 ÷ 12), × 2 twice a month,
  and ÷ N every N months.
- **Allowance** (`allowanceCents`): the largest of S and, for each k from 1 to H,
  ⌈(what the next k months need − what is held) ÷ k⌉. H is 36 months for week cadences, N for
  every N months, and 1 otherwise. A record that is behind spreads the shortfall evenly until
  the first month that needs it.
- **Cap** (`capCents`): the most a record holds after a month's allowance. It is the largest
  buffer plus the fullest month's need: 6.21 periods weekly, 4.09 every 2 weeks, 2 twice a
  month, and one payment every N months. Every 3 weeks or more takes the weekly buffer of 1.21
  plus its fullest month (3.21 every 3 weeks, 2.21 from every 5). The caller applies it, as
  `projectFunding` does.
- **Prorated set-aside** (`proratedSetAsideCents`): the least a record can hold and still
  collect exactly S. It is "Already set aside"'s default before the Ledger's free money caps
  it. It can be a few cents under the design's `amount × (N − months left) ÷ N`, which then
  costs nothing extra.
- **Projection** (`projectFunding`): the rule replayed month by month, collecting each
  allowance and spending each period. Row hints and projected warnings read it rather than
  assuming S.

The worst cases behind the buffer and the 36-month horizon are checked over a 400-year calendar
in `schedule-tests/worst-cases.spec.ts`.

**The design table's 2028 rows are wrong.** In its weekly example, a record holding $0 at the
start of 2028 collects $435.00, then $435.14, not a steady $434.82. The 20 months through
August 2029 hold 87 Fridays. `schedule-tests/weekly-example.spec.ts` follows the rule.
