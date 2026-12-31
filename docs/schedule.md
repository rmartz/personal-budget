---
type: Reference
title: Cadences and smoothed funding (src/lib/schedule)
description: How a Bill's or Budget's cadence turns into due days, and how its monthly funding is smoothed — the steady amount, the catch-up spread, the horizon, the cap and the prorated "Already set aside" default — in the pure src/lib/schedule module; and how the ledger replay uses it, with the funding order (Bills due first), Bill caps, and writeDueBills writing Bill payments ahead on every read of Ledger data, with no daily job, safe to run at once; and what editing a Bill (same or new schedule), deleting it, or editing one payment does to the payments written ahead; which due day the Edit dialog shows; what the Ledger page's "Estimated set-aside" lines total; why a Bill's average monthly cost can differ from what it is collecting; and how a payment the Ledger couldn't cover is owed and repaid.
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
  assuming S. The exception is a Bill's average cost (`costText`), which is S: the Bills page
  and the Bill's own page show it as "Avg. $100 a month", and leave it out for a monthly Bill
  at its usual amount. While a Bill catches up it collects more than that, since the allowance
  spreads what is missing over the months left. The average and the hint are costs, so both
  round up to the dollar ([Figures and states](ux/guidelines.md#figures-and-states)).
- **A Bill's hint** (`fundingHint`): names a later amount only when the projection settles at
  it for at least a year (`settledFrom`), so a dip around a payment, or a change from next
  month, isn't one: a change from next month shows the lasting amount alone. Nor is a drift of
  less than $1, which the steady amount has from month to month: the hint shows the most
  collected in those months. It says "until" a
  month only when every month before the lasting amount is at this month's amount; otherwise it
  shows the lasting amount alone.

The worst cases behind the buffer and the 36-month horizon are checked over a 400-year calendar
in `schedule-tests/worst-cases.spec.ts`.

**The design table's 2028 rows are wrong.** In its weekly example, a record holding $0 at the
start of 2028 collects $435.00, then $435.14, not a steady $434.82. The 20 months through
August 2029 hold 87 Fridays. `schedule-tests/weekly-example.spec.ts` follows the rule.

## In the ledger replay

A Budget with a cadence, and every Bill, collects through the same replay as a monthly Budget
(`computeLedgerGoalFunding`), in `src/lib/budgets/cadence-allowance.ts`:

- **Each month's allowance is fixed once**, the first time the replay needs it in that month,
  from what the record held when the month began before any of its allowance
  (`heldBeforeAllowanceCents`). Spending during the month never changes it. Next month's, which
  deposits may collect ahead, is the second row of the same `projectFunding` call. An opening
  ("Already set aside") is money the record holds, not an allowance, so it lowers what its
  months collect.
- **The Ledger page's "Estimated set-aside for Bills" and "for Budgets" lines** show one amount a
  month: the larger of this month's total and next month's (`largerTarget`). It compares the
  totals, not each Bill's own larger month, so it is higher while a Bill catches up and drops
  once it has. `monthlyTargets` works out both months, Bills apart from Budgets. A Bill adds its
  allowances, projected from what it held when the month began. A Budget adds its monthly amount,
  or its steady one with a cadence, even at its carryover cap; one saved with neither is left
  out. Deposits never move a target. Next month's keeps its value when the month turns, unless a
  Bill's month ended short (the next one then makes up what is missing) or its amount changed
  after a payment (#1321). Neither line shows while a record of the Ledger can't be read.
- **What a Bill held when the month began** (`monthStartTracker`) is recorded by the replay,
  plus an opening taken since and less what a lowered cap gave back, and a Bill's row, its Edit dialog and its target
  project from it. `cadenceAllowance` still works it back from the collections
  (`heldBeforeAllowanceCents`), so the two can differ when an amount is lowered after money
  was collected for that month, even by a deposit in the month before (#1358).
- **The funding order** (`fundingTier`) sorts each collection pass: Bills due in the month the
  pass collects for, then the other Budgets, then the Bills not due then, each tier by priority.
  A Bill whose old schedule had a payment written in the month, on or before a mid-month
  schedule change, counts as due.
- **The cap**: a Bill's is `capCents`, plus what it has spent and what it has collected for
  next month. A Budget with a cap takes the larger of its own and `capCents`, and one with no
  cap (#1082) carries over all it doesn't spend. The allowance is capped the same way.
- **Cost**: `periodCountIn` remembers each cadence's period count per month, which the 36-month
  horizon asks for on every allowance. With six fast-cadence records over two years of
  transactions, the replay takes about 30 ms, against 13 ms for the same records as monthly
  Budgets (94 ms before the period counts were remembered).

Which of a Bill's payments Reconcile holds cash for is in
[the schema's design notes](database-schema.md#design-notes) ("Holding cash for Bills" and
"Which Bills count as paid").

Each Bill's payments are written ahead, through the end of next month
(`billHorizon`, the latest month Reconcile opens), by `writeDueBills`
(`src/server/data/due-bills.ts`, the pure part in `src/lib/bills/due-payments.ts`). There is
no daily job (that is #844, after the MVP), so reads keep payments written. These run it
first, through `writeDueBillsBeforeRead`:

- every server read that closes ended months (`closeEndedMonths`);
- every API GET (`withIdentity`, which every route goes through);
- every MCP tool call (`defineTool`, which every tool goes through).

So no server read can miss it. A client page that reads Ledger data through a live subscription
is covered by the GET it also loads from. Saving a new Bill (`createSavingsGoal`, which the Bill
dialog's `createBill` uses) calls `POST /api/bills/due-payments`, so its payments show straight
away. When nothing is due, that costs one read of the Ledgers' records. Editing a Bill
(`editBillIn`) writes no payment of its own. On the same schedule it gives the payments that
haven't posted and that the user hasn't edited the new amount, name and estimate mark, in place,
so a skipped one stays skipped. On a new schedule (other due days from today on, not just a
moved anchor) it deletes every payment that hasn't posted, edited ones too, which its Edit
dialog says first (a skipped one is written again if the new schedule has its day), and moves
`nextDueOn` to the new schedule's first due day from today. Either
way it then calls the same endpoint. The Edit dialog shows the next due day from today, not the
anchor (`nextDueOf`), and saves the stored cadence untouched unless a schedule field changes. When
its next payment falls in a shorter month, a Bill due on the 31st stays on it and the dialog says
so. A new schedule by the month keeps the 31st too while the date shown is left alone. When it
never falls in a month with that day, or would put a payment before the date shown, that date
becomes the anchor instead (`withDayOfMonth`) and the dialog says the day moves. Deleting a Bill
deletes its payments dated after today.
The Ledger's history and the Bill's own page (`/bills/{id}`, #1323) both edit a payment in
`EditLedgerTransactionDialog` and skip one in `DeleteTransactionDialog`, and both save through
`src/services/goal-purchase.ts`. To change how a payment is edited or skipped, change those, and
both pages follow.
Editing one payment's amount on a varying Bill (`paymentEditIn`, in `updateTransaction`) makes
it the Bill's amount from today on, unless a later payment already holds an actual (no estimate
mark, posted or not), and the Bill's unedited payments after it follow, in the same write; a
save clears its estimate mark when the amount changes or once the payment has posted, so a note
on a future payment confirms nothing. An amount entered on Reconcile always clears it, at the
same figure too (`isActualAmount`, #1375): that is how its "It was $120.00" button confirms a paid
payment's estimate. Confirming changes only that payment, like any save at an unchanged amount: the
Bill keeps its own amount even when that differs.

Runs at once are safe. Each payment is created only if its key holds nothing, and each
`nextDueOn` moves only after the payments, only from the value the run read, and never onto a
Bill deleted meanwhile. A run that read a Bill before an edit gave it a new schedule removes the
payments it just wrote that the new schedule has no due day for. Two gaps remain: a Bill deleted
mid-run can still get that run's payments, and a run racing an edit can leave payments at the
old amount or miss a due day (#1320). Due days before a Bill was created, or while it was
closed, are passed over, and so, in the month an edit gives a Bill a new schedule, are the new
schedule's due days before the edit; the old schedule's payments on or before the edit day are
funded as written, at their old amount (`dueDaysBeforeChange`). A due day both schedules share
on the edit day keeps the old payment, so it is funded at the old amount and passed over for the
new schedule. Each payment's `goalId` names its Bill, so the replay counts it as the Bill's
spending. A payment its funding doesn't cover is owed: the Ledger's free money goes down by it once
(`availableLedgerMoney`), later deposits repay it, and the Bill's set-aside amount stops at $0
(`billRowFacts`).
