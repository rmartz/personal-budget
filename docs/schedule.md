---
type: Reference
title: Cadences and smoothed funding (src/lib/schedule)
description: How a Bill's or Budget's cadence turns into due days, and how its monthly funding is smoothed — the steady amount, the catch-up spread, the horizon, the cap and the prorated "Already set aside" default — in the pure src/lib/schedule module; and how the ledger replay uses it, with the funding order (Bills due first), Bill caps, and writeDueBills writing Bill payments ahead on every read of Ledger data, with no daily job, safe to run at once; what a Budget that repeats weekly, every 2 weeks or twice a month collects, has left in its current period and carries over; the rules a Budget's money follows when its amount is lowered or raised or its days or repeat change, with examples; what a Bill keeps when its amount is lowered, and when one payment to come is raised, lowered, moved or skipped, and what its month costs once some of its payments are made; who shares the money a lower Goal target or Bill, a cap or a closed record gives back; and what editing a Bill (same or new schedule), deleting it, or editing one payment does to the payments written ahead; which due day the Edit dialog shows; what the Ledger page's "Estimated set-aside" lines total; why a Bill's average monthly cost can differ from what it is collecting; and how a payment the Ledger couldn't cover is owed and repaid.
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
(`computeLedgerGoalFunding`). A Bill's rules are in `src/lib/budgets/cadence-allowance.ts`, and a
Budget's are [below](#a-budget-that-repeats-faster-than-monthly):

- **What a Bill's month costs** (`monthNeed` in `bill-need.ts`, #1321): the payments made so far
  that month at the amounts stored on them, plus its due days not paid yet, each at the amount in
  force on it. So a new amount never changes what a payment already made cost, or one that is late.
  Two kinds of due day never count, since no payment is written for them: one before the Bill was
  created, and one of a new schedule before the day it took over. Nor does one the user skipped. A
  due day still unpaid at the
  month's end counts in the next month too, but not after that. That keeps the money for a payment
  moved into the next month, which the Bill may hold past its cap (`beyondCapCents`). A payment the
  user changed counts as they left it ([below](#a-bill-payment-the-user-changed)).
- **A Bill's allowance for each month** (`cadenceAllowance`) comes from what the record held when
  the month began, before any of its allowance, and what the month costs. Deposits never change
  it. Next month's, which deposits may collect ahead, is the second row of the same
  `projectFunding` call. An opening ("Already set aside") is money the record holds, not an
  allowance, so it lowers what its months collect.
- **The Ledger page's "Estimated set-aside for Bills" and "for Budgets" lines** show one amount a
  month: the larger of this month's total and next month's (`largerTarget`). It compares the
  totals, not each Bill's own larger month, so it is higher while a Bill catches up and drops
  once it has. `monthlyTargets` works out both months, Bills apart from Budgets. A Bill adds its
  allowances, projected from what it held when the month began. A Budget adds its monthly amount,
  or its steady one with a cadence, even at its carryover cap; one saved with neither is left
  out. So the Budgets line leaves out what a Budget with a cadence collects beyond that: its
  buffer in its first month, and its catch-up after a month that ended short. Deposits never move a target. Next month's keeps its value when the month turns, unless a
  Bill's month ended short (the next one then makes up what is missing) or its amount, or a
  payment's, changed. Neither line shows while a record of the Ledger can't be read.
- **What a Bill held when the month began** (`monthStartTracker`) is followed by the replay month by
  month, plus an opening or earmark taken since and less what a lower amount, or a lowered or skipped
  payment, gave back. The Bill's
  allowance, its row, its Edit dialog and its target all start from it. Don't work it back from
  what the Bill holds now: that can't tell money given back from money never held (#1358).
- **The funding order** (`fundingTier`) sorts each collection pass: Bills due in the month the
  pass collects for, then the other Budgets, then the Bills not due then, each tier by priority.
  A Bill that made a payment in the month counts as due, whatever its schedule is now.
- **The cap**: a Bill's is `capCents`, plus what it has spent, what it has collected for next month
  and what late payments, and those the user raised or moved, cost beyond the schedule
  (`beyondCapCents`). The allowance is capped the same way. A
  Budget's is its own carryover cap, never `capCents`.
- **Cost**: `periodsStartingIn` remembers each cadence's period starts per month, which the 36-month
  horizon asks for on every allowance and each Budget on every day. Five years of 3,300
  transactions with eight Budgets replay in about 0.35 s when they repeat faster than monthly, and
  0.11 s when they are monthly (measured on a laptop, #1376). Working the starts out each time
  took over four times as long. `monthNeed` keeps each Bill's last answer and its payments by month:
  five years with 30 Bills and 4,300 transactions replay in about 0.37 s. Both rely on the replay
  never changing a record or a list of payments in place.

### A Budget that repeats faster than monthly

A Budget repeats weekly, every 2 weeks, twice a month or monthly (#1307). A monthly one stores a
`monthlyAmount` and no cadence, as before. A faster one stores a cadence and a `periodAmount`. For
each of them the replay keeps one record of how much money is in each period (`PeriodMoney`, in
`src/lib/budgets/period-money.ts`), and a monthly one's period is its month. The record is filled in
`period-money-fill.ts`, changed in `period-money-change.ts` and `period-money-move.ts`, and run
through the replay by `budget-periods.ts` and the `budget-period-*.ts` files beside it. Every change
starts from `ownMoney` (`period-money-own.ts`): what the current period has of its own money, less
what already covered earlier spending ahead.

- **It collects what its periods are short of.** This month's come first, with the buffer, then
  next month's. Overspending never raises that. Money left over never lowers it, except what is past
  the carryover cap, which first fills its own short periods. A Budget that isn't behind collects S in a month.
- **It keeps a buffer** for months with more periods (5 weeks, or 3 fortnights): what it must
  still hold after the month's last period. The buffer isn't shown as money to spend, unless a
  move uses it to begin a period early.
  The row shows what the Budget holds for later as "kept for later periods" (`keptAmount`): the
  buffer and the month's later periods, less any spending ahead. A lower amount can leave money for
  months after the next (rule 3), which the row shows there too, for a monthly Budget as well. That, what
  is left and what is set aside for next month add up to what the Budget holds, unless it has
  spent past what it keeps too.
- **What the current period has left** (`periodFigures`) is all the Budget holds, less what is in
  later periods. That is the period's amount, plus what earlier periods left, less its spending.
  Spending past it is neutral and comes off the next period.
- **A period belongs to the month it starts in,** so a week that runs past the month's end is
  paid for by the month it began in.
- **The carryover cap means what it does on a monthly Budget:** the most it carries over unspent.
  The current period's amount, the month's later periods, the buffer and next month's collection
  never count towards it (`periodHeadroomCents`). What is past the cap leaves when a period
  starts, as a monthly Budget's does on the 1st. $0 carries nothing over.
- **A lower carryover cap applies when the next period starts** (`updateCap`, the owner's choice,
  #1398). It never takes what the Budget has now, which was carried over under the old cap, and
  deposits still count against the old cap until then. A $25 monthly Budget with $75 on March 31,
  whose cap is set to $50 that day, keeps the $75. On April 1 it carries over $50, so with April's
  $25 it has at most $75. A cap set on a period's first day waits for the period after. A higher cap,
  or none, counts at once, so lowering a cap and putting it back within a period changes nothing.
  Moving its days can begin a period, which applies a cap lowered before that day. While the cap
  waits, the Budget's row says when it applies if more than it was carried over.
  `lowered-caps.spec.ts` pins it.
- **A new one** asks for the current period, the month's later ones and the buffer
  (`budgetOpeningCost`), and its opening counts as its first month's collection.
- **Changing how it repeats** applies from that day and leaves earlier months alone
  (`priorSettings`). The new periods take what the old ones held, the current one first, up to its
  whole amount, even if that leaves the month's later ones short until a deposit (the owner's choice,
  #1376). What is left never goes down, even past the new amount, and the rest is kept for later
  periods (`restartPeriods`). A lower carryover cap still waits for the next of the new periods.
- **Moving it to other days** (weeks from Sunday, not Monday) keeps what it had left, spent ahead
  included. Each month's money stays in its month: a move can start a period early, but only with
  money this month already has, or the buffer kept for a month with a period more. If some of
  the current period was already spent, a move that begins a new one gives it a whole period's money,
  and moving back keeps it: with $100 spent on January 5 and $80 on the 12th, moving to weeks from
  the 13th and back the next day leaves $100, not $20. That comes from later periods and the buffer,
  which a month gives at most once. A new Budget nothing was spent from is rewritten as if created
  that way, when that asks for no more to start with (`withRepeatRewritten`).
- **Its anchor is a start on or before the day it is saved** (`weeksCadence`,
  `twiceMonthlyCadence`), since no period falls before the anchor. Saving the same schedule again
  keeps the stored anchor (`sameSchedule`), so an edit of the name restarts nothing, and neither
  does changing it and back on one day.
- **Every 2 weeks asks when the current 2 weeks started** and takes only today or one of the 13 days
  before it (`twoWeekStarts`), so nothing is counted back from a later date. Edit shows the current
  period's start, not the stored anchor. Starting a Budget on a future date is
  [#1411](https://github.com/rmartz/personal-budget/issues/1411).
- **Two days of the month must differ in every month** (`areDaysApart`): the 28th to the 31st are
  all February's last day, which would collect for two periods and start one.
- **A slower cadence is refused** in the code every save goes through (`assertBudgetRepeats`, in
  `rewriteLedgerGoals` and `createSavingsGoal`). One already stored still reads and takes other
  edits, and the edit form asks for its amount again.

### The rules a Budget's money follows

The owner's five rules (#1376), which the replay applies to every past change too, so nothing about
them is stored:

1. **A Budget's money comes only from deposits**, its opening and what other records give back.
2. **Each period may use up to its amount,** from money the Budget holds.
3. **Lowering changes what is added, from the next period on,** and gives nothing back. The amount is
   what each period adds. The current period keeps what it was given, and a deposit tops it up only
   if it was given less than the new amount. As the next period begins, each later one is brought
   down to the new amount, and what they held past it fills periods further on, soonest first
   (`spreadLowered`), so those months collect less from deposits. What next month has
   set aside (`aheadCents`) counts that from the day of the change. What is unspent carries over, and
   only the carryover cap gives any of it back. Lowering and putting it back within one period
   changes nothing, unless a deposit comes in between: it is shared by the lower amount.
4. **Raising moves nothing.** Later deposits fill the higher amount, and a deposit that pays part of
   it adds that much at once: $100 a week raised to $140 has $125 after a $25 deposit. Until deposits
   have paid for the raise, undoing it changes nothing, and the Budget's own leftover pays for none
   of it (`paidAmount`). Once they fill one period at the higher amount, the raise counts as paid
   for in later ones too, so what is left over past the cap may fill those.
5. **Spending ahead stays** until a period's own money or a deposit covers it.

Seven cases need a rule of their own. Each example is a $100 weekly Budget from Monday, January 4,
which opens with $482.16. `amount-examples.spec.ts` and `lowered-amounts.spec.ts` in
`goal-ledger-funding-tests/` pin them:

- **A late deposit also covers this month's earlier periods, up to the carryover cap.** Raised to
  $140 on January 5, it has $300 left on January 19. A deposit on the 20th adds $40 for each of the
  three weeks, so $420. With a $50 cap, already full, only the current week gets its $40.
- **Money past the cap first fills the Budget's own short periods** (`keepPastCap`), never a raise.
  With a $0 cap and no deposits, the $100 unspent on January 31 stays, since February holds only
  $82.16 for its first week. A monthly Budget's covers nothing of its own new month: all of it is
  shared.
- **A period spends its own amount before money carried over.** With $100 carried over and $80 spent
  this week, $120 is left. Lowering to $60 leaves the $120, and the next week has $180.
- **A lower amount with a carryover cap gives back only what is past the cap.** Lowered to $60 on
  January 12 with $200 left, it has $200 that week. The week of the 18th adds $60: $260 with no cap,
  or $110 with a $50 cap, with the rest first filling its own short weeks.
- **A monthly Budget keeps what it set aside.** A $400 one that holds February's $400 too and is
  lowered to $100 in January keeps January's $400. In February it has $100, with $100 set aside for
  March and $200 kept for April and May, so it collects nothing more until May.
- **A period that a move begins counts what was spent since its first day.** $100 is spent on
  January 5, $90 on Tuesday the 12th and $30 on the 13th, so $20 is spent ahead. Moved on the 14th
  to weeks from Wednesday, the new week has $100 less the $30: $70.
- **A move can start a new week early while the Budget is spent ahead,** with money already set aside
  for the same month. $100 is spent on January 5 and $150 on the 12th, so $50 is spent ahead. Moved
  on the 13th to weeks from that day, it has $50 left on the 13th, not from the 18th. The weeks after
  it come early too, so the month's last one, from the 27th, gets only the $82.16 kept for a longer
  month. The Budget holds $232.16 throughout, and nothing is left for February until a deposit.

More about changes:

- **Money is spread over the next 12 months at most** (`fillLater`), and the last period holds the rest
  until its month is close. Otherwise a large sum kept at a few cents a month would fill thousands of
  periods. `kept-for-later.spec.ts` pins it.
- **Spending on the day of the change counts as made before it** (`takeSpendingBeforeChange`), for
  a Goal's lower target, a lower Bill and a new repeat, since changes are stored without a
  time. This is deliberate: it keeps money already spent from being given back. Spending recorded
  after a record was created or a Goal moved away that day still counts as made after the change,
  since the freed money may already have gone there. For the same reason, lowering a Goal's target
  by any amount on a day it is overspent holds that day's deposit for it, as if the spending came
  first, until a later deposit is shared.
- **On the first day of a month or period,** money past the carryover cap in force the day before (or
  a higher one set that day) leaves before a change made that day counts.
- **A change on the day a Budget is created** isn't a change: it always had the new settings. So a raise
  counts at once, and with $90 spent, lowering $100 a week to $60 that day leaves $30 spent ahead. A
  day later it would leave $10.
- **A new Budget nothing was spent from** is the exception to rule 3: lowering its amount rewrites it
  as if it was created that way, when that asks for no more to start with, and the opening money it
  no longer takes stays free (`editLedgerRecordIn`, `withRepeatRewritten`). Its carryover cap waits
  like any other.
- **Bills** have their own rule, [below](#a-bill-with-a-lower-amount).

`goal-ledger-funding-tests/amount-rules.ts` and the `amount-rules-*.ts` files beside it state most of
these rules as properties, which `amount-rules.spec.ts` checks over seeded random histories.
Named examples cover the rest, such as what fills a short period past the cap. Add a
property there for a new rule.

### A Bill with a lower amount

A lowered Bill keeps what the same Bill would need if it had always had the new amount (#1376),
in `settleBillChange` (`bill-lowering.ts`):

- **From before this month** (`heldOnceLowered`), the smaller of what it held and what it would
  have held by now at the new amount, with every month's allowance collected. That is projected
  from the day it was created, with the amount it opened with as it was entered. A schedule whose
  first due day is later than the Bill's own is read as if it had always run (`cadenceSince`), so
  moving the due day before lowering keeps no more.
- **What this month's payments cost beyond the new schedule** stays too: money already spent is
  never given back.
- **This month's and next month's allowances** from there.

The rest that is unspent is [shared](#sharing-money-a-record-gives-back). What is left is recorded
again as held before, for this month and for next month, so raising the amount later collects what
was given back. Raising moves nothing by itself, though a Bill raised on the 1st keeps money past
its old cap that would have left that day. A new schedule goes through the same steps, since
it can need less even at a higher amount. The day's payments count as made before the change, so a
Bill lowered on the 1st begins that month with its old cap.

A Bill changed on the day it was created always had the new amount and schedule, as a Budget does.

After a payment at the old amount, a weekly or 2-weekly Bill can hold less than one always at the
new amount, by up to about half a payment at the old amount, because the larger payment used part of
its buffer. It still covers this month and next, and later months rebuild the buffer.

`goal-ledger-funding-tests/bill-rules.ts` states these rules as properties over seeded random
histories, and `lowered-bills.spec.ts` has the examples.

### A Bill payment the user changed

**What the user entered is never changed to fit a change made elsewhere**, and a change counts only
from the day it is made. Raising next month's payment never takes back part of a deposit made on an
earlier day. We only settle the difference when it is needed (the owner's rule, #1404). Changes have
no time of day, so one counts for the whole of its day: a deposit made earlier that same day is
shared as if the change came first, as it is when a Bill or Budget is raised.

A payment to come that is given another amount or day, or is skipped, is recorded on its Bill under
its due day and the day of the change (`paymentChanges`,
[stored shape](database-schema.md)). The replay reads only posted payments and this record, so days
before a change keep their figures:

- **At a higher amount**, nothing moves. Later deposits collect the rest, and the Bill may hold that
  much past its cap. As with a raised Bill, a raise or move on the 1st keeps money past the old cap that
  would have left that day. The amount stays its own when the Bill itself is lowered, even if the Bill
  had come to the same amount in between (`followsItsBill`).
- **At a lower amount, or skipped**, the Bill gives back that day what it no longer needs, at most
  what the change saves, and it is [shared](#sharing-money-a-record-gives-back). A skipped payment
  counts in no month. When a later payment still needs the money, the Bill keeps it: skipping the
  first one leaves what a Bill first due a month later would hold.
- **Moved**, nothing moves. One moved to an earlier month is saved for in that month, not in its own.
  One moved later counts from its own month through the one it is moved to, however far.
- **Back at the Bill's amount and day**, it follows the Bill again (`followsBill`). So does each
  payment a new schedule writes again. A payment put back on a due day the schedule no longer has
  keeps its own record, since nothing else says it is still to be paid. One moved past a new schedule
  is deleted, and counts as skipped.

`payment-records.ts` writes the record, in the same write as the payment's own edit or removal.
`paymentChangeOn` reads it, and `monthNeed` gives what later months cost beyond the schedule
(`changes`), which the projections of a Bill's row, hint and targets take. The Goal deposit rate
(`cadenceDrawCents`) leaves them out: it asks what a Bill takes in a usual year. A skipped payment leaves no transaction, so
Reconcile, the cash warnings and the lists of payments don't see it.

A payment changed before this was recorded has no date, and works as it did then: one skipped counts
in its own month and the next, and one at a higher amount of its own counts at the Bill's amount.
Changing it again, or its Bill on the same schedule, records it from that day (`changesOnEdit`). So does
an edit to a varying Bill's payment for the earlier payments it leaves at the old amount.

`goal-ledger-funding-tests/payment-rules.ts` states these rules over the same random histories, and
`changed-payments.spec.ts` has the examples. `saved-payments.spec.ts` checks random changes made
through the app's own writes, so it finds a write that forgets to record one.

### Sharing money a record gives back

**Money is unassigned only when no Bill, Budget or Goal can take it** (#1376). There is one way to
share money (`fundGoals` in `src/lib/goal-ledger-pool.ts`), whether a deposit brought it or a
record gave it back: it refills a Ledger below zero, then goes to Bills due, Budgets, other Bills
and Goals. Money given back is shared as a deposit of that amount on that day would be, except
that:

- The record it came from takes none of it. When several give money back as a day starts, all give
  first, then each one's is shared, by priority.
- Several changes on one day take effect together, so a Budget raised that day can take what
  another gave back that day, as it would from a deposit.
- It isn't income, so it stays out of the Goal deposit rate and is no transaction.
- Changes and closings are stored without a time, so records created that day take none of it, nor
  does a Goal closing that day of what comes back as the day starts.

It covers a Goal's lower target, what a lowered Bill or a lowered or skipped Bill payment no longer
needs, unspent money past a carryover cap as a month or period begins, everything unspent in a record
that closes (its opening too), what a Goal arriving from another Ledger can't hold, and what one
leaves behind. A Budget's lower amount gives nothing back.

These are deliberate and don't break the rule:

- **Deposits held to match an overspent Goal** stay unassigned until it is repaid (#759).
- **Unassigned money is never handed out later.** A new Goal takes none of it. A new Budget or
  Bill does take from it when created, and a Goal's "Already saved" is what the user says it holds.
- **Deleting a brand-new, unused record, or lowering its amount,** puts things back as if it never existed or
  was created that way.

`goal-ledger-funding-tests/period-walk.spec.ts` compares the replay day by day with a plain
period-by-period count, and `monthly-and-bills-pinned.spec.ts` pins what monthly Budgets and
Bills replayed to before Budgets had periods, updated for #1376 (its comment says how).

Which of a Bill's payments Reconcile holds cash for is in
[the schema's design notes](database-schema.md#design-notes) ("Holding cash for Bills",
"Which Bills count as paid" and "When a paid Bill's cash is freed").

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
Bill keeps its own amount even when that differs. An edit in the Ledger that leaves the amount as
shown keeps the one stored now (`shownAmount`, #1337), so a new note can't undo an amount just
entered on Reconcile.

Runs at once are safe. Each payment is created only if its key holds nothing, and each
`nextDueOn` moves only after the payments, only from the value the run read, and never onto a
Bill deleted meanwhile. A run that read a Bill before an edit gave it a new schedule removes the
payments it just wrote that the new schedule has no due day for. Two gaps remain: a Bill deleted
mid-run can still get that run's payments, and a run racing an edit can leave payments at the
old amount or miss a due day (#1320). Due days before a Bill was created, or while it was
closed, are passed over, and so, in the month an edit gives a Bill a new schedule, are the new
schedule's due days before the edit. The payments already made that month are funded at the
amounts stored on them, whichever schedule wrote them
([What a Bill's month costs](#in-the-ledger-replay)). A due day both schedules share on the edit
day keeps the old payment, so it counts once, at that payment's amount. Each payment's `goalId` names its Bill, so the replay counts it as the Bill's
spending. A payment its funding doesn't cover is owed: the Ledger's free money goes down by it once
(`availableLedgerMoney`), later deposits repay it, and the Bill's set-aside amount stops at $0
(`billRowFacts`).
