---
type: Reference
title: What Reconcile is for, and what it counts as unallocated
description: The goal every change to Reconcile must keep (enter balances and upcoming Bills once a month, follow the recommendations and walk away), what "unallocated cash" means, why a Ledger deposit dated after the balances stays scheduled until they are entered again, what happens when the Holdings are worth less than the Ledgers have invested, and when a Ledger's Bill leads to a sale.
resource: src/lib/reconciliation/
tags:
  [
    reconcile,
    reconciliation,
    unallocated cash,
    scheduled deposits,
    ledger money not invested,
    market drop,
    selling for a bill,
    kept investments,
    ledgers,
    bills,
  ]
---

# What Reconcile is for

Read this before changing Reconcile or the figures behind it (`src/lib/reconciliation/`).

## The goal

A user enters their balances and upcoming Bills **once a month**, follows the recommendations and
can walk away until the next time:

- everything due before then is covered, from the right account;
- anything called unallocated really is.

So when a figure can't be sure, it understates what is unallocated. Nothing may depend on the
user coming back during the month, and passing time alone never creates a shortfall. Corrections,
such as a Bill's Paid box, are optional.

## Where the cash goes

`calculateReconciliation` works a month out, in the browser for /reconcile and on the server for
the dashboard's data, /investments, the MCP tools and closing a month, so all of them agree. Cash
in the accounts covers, in order: Bills, credit cards and Reserves, the Ledgers' cash, the deposits
scheduled for Ledgers, a recommended buy, then the Ledgers' money not invested. What is left is
**unallocated cash**, never "free" ([Copy style](ux/guidelines.md#copy-style)).

In an open month the Cash tiers table lists, under each account, sums its target includes:
"Credit cards" (statements) and "Bills" under an Everyday account, and "Credit card reserve" under
the account holding the cards' charges that aren't on a statement yet. That is a Savings account,
or the Primary account when there is none. In a cash gap the targets are lowered but these sums
aren't, so a sum can be more than the target beside it.

The Cash card's worked figures show the same money in two rows (`cashBreakdown`): **Bills** is the
sum of the "Bills" lines, and **Credit cards** is the sum of the "Credit cards" and "Credit card
reserve" lines. With no Everyday account the two rows still count all of it, but Cash tiers lists
only the "Credit card reserve" line
([#1430](https://github.com/rmartz/personal-budget/issues/1430)).

A closed month gets the two rows only when the Bills and cards it kept add up to what its result
held (`closedHeldForCards`). Otherwise it keeps one row, "Bills and credit cards".

How Bills are held and when they count as paid is in the
[database schema](database-schema.md) ("Holding cash for Bills" and "Which Bills count as paid").

## Deposits scheduled for Ledgers

A deposit counts as Ledger cash only if it is dated **on or before the day the balances were
entered**. A later one can't be in those balances, so it stays "Scheduled for Ledgers", even after
its date, until newer balances are entered. With different entry days the oldest decides
(`oldestEntryDay`), since nothing says which account a deposit goes into. If any balance's day
isn't known, a deposit counts from its own date.

- Every deposit through the month's end is scheduled, with the part over a cash cap, which is to
  invest. For a month opened early that includes those dated before it starts. In an overspent
  Ledger only what goes above $0 counts (`ledgerCounts`).
- They come off the cash no Ledger holds yet, never below $0. The card says how
  much of them the cash doesn't cover (`notCovered`), and nothing about where it would come from.
- They can lower or remove a buy. They never cause a sale, a transfer or a shortfall. A Bill or
  expense may count before the deposit that pays for it, so together the Ledgers sell only what
  they would with the scheduled deposits in (`withoutEarlySale`). Investments that are ahead by
  what is scheduled to invest aren't sold as a gain either.
- A buy already recorded for a scheduled deposit has left the accounts, so it comes off what is
  scheduled (`scheduledAfterBuys`).
- A starting balance is money already there, so it counts from its own date. Before that, its
  cash part is scheduled. An investment move brings no money in and also counts from its own date.
- A transfer between Ledgers brings no money in either, so it is never scheduled. One that moves
  money a waiting deposit still has to bring waits with it (`splitWaiting`), and only as
  much of it as its Ledger doesn't hold.
- `GET /api/ledger-figures` returns the counts for each day the balances could have been entered
  (`enteredEarlier`), so the page switches as a balance is typed (`countsOnEntryDay`), and what the
  Ledgers called for in earlier months (`earlierMonths`) and what was stored for them
  (`pastMonths`, [below](#cash-before-a-sale)).

**Accepted tradeoff:** a buy that comes from a deposit dated after the balances waits until they
are entered again. If that is only in the next month, Balanced and Conservative never recommend it,
and the money shows as [Ledger money not invested](#ledger-money-not-invested). Money assigned on the
entry day counts at once.

**Known limit ([#1369](https://github.com/rmartz/personal-budget/issues/1369)):** an expense or a
transfer between Ledgers dated after the balances can still change the unallocated cash when its
date comes. **Conservative understates it** while a gain covers what is scheduled to invest: it keeps
that gain and the deposit's cash too, since the gain may be a buy that wasn't recorded.

## Ledger money not invested

The Holdings can be worth less than the Ledgers count as invested: a market drop, a buy the user
didn't make, one cut because cash was short, or a sale beyond what the Ledgers called for, such as
one that covered a cash shortfall. Nothing recorded tells these apart, so **every
shortfall is treated alike** ([#1368](https://github.com/rmartz/personal-budget/issues/1368),
decided by the owner). That money belongs to the Ledgers, so it is never unallocated.

- **A sale the Ledgers call for is smaller by the shortfall**, down to no sale, as far as
  that money is in cash (`saleAlreadyInCash`).
- **What is still short after the trade is its own line** on the Cash card (`notInvested`), as far
  as the cash goes once the scheduled deposits have theirs. It never causes a sale, a transfer or a
  cash gap.
- **Aggressive recommends buying it** with the cash left after everything Reconcile needs, or as
  much of it as that cash covers, so it never shows the line. **Balanced and Conservative show the
  line and recommend nothing**, so a user who chose not to buy isn't pressed.
- A sale needed because cash is short is unchanged.

So unallocated cash is the same under Aggressive and Balanced, and Conservative adds only a gain it
sells. For example, with $4,000 invested by the Ledgers, Holdings that fell to $3,000 and $2,000 of
cash left, Aggressive buys $1,000. The others show $1,000 not invested, and all show $1,000
unallocated.

The accepted cost: after a market drop, the cash to buy the loss back is kept out of unallocated
cash under every posture.

## Cash before a sale

A Ledger short of cash for a Bill or an expense draws on what it has invested, which calls for a
sale. **Nothing is sold while cash nobody needs can cover it**
([#1432](https://github.com/rmartz/personal-budget/issues/1432), decided by the owner). Another
Ledger's cash is never used.

- What the Holdings are behind comes off the sale first (above). Then cash covers the rest
  (`saleCoveredByCash`), and only what it can't cover is sold. A gain Conservative sells counts as
  cash.
- **Once a sale is recorded, Conservative counts it as the gain first** (`soldAsGain`) and only the
  rest towards the Ledgers' sale. The other way round, selling the recommended gain would leave as
  much again to sell.
- **Deposits scheduled for the Ledgers don't come off that cash first** (decided by the owner on
  2027-01-01), even when the cash then doesn't cover all of them (`notCovered`). A sale waits until
  it is needed, and the app doesn't project income, so a shortfall that is only projected never
  causes one. Scheduling or raising a deposit never adds to a sale.
- It covers every sale the Ledgers call for together: Bills, expenses, Goal purchases and moves
  back to cash.
- Example: a Ledger has $500 in cash and $1,000 invested, and its Rent is $800. With $5,000
  unallocated nothing is sold and $4,700 is left. With $100 the sale is $200, and with none $300.
- It changes an example from [#1368](https://github.com/rmartz/personal-budget/issues/1368), a buy
  cut short that a Bill then calls to sell: it sold $500 and left $500 unallocated, and now it
  sells nothing and leaves $0.

**Kept investments.** In the example the Holdings are then $300 ahead of the Ledgers, which is no
market gain. `keptInvestments` works that amount out on each read from the Ledger transactions,
recorded trades and holding values, and no later month reads a stored figure for it, so a trade
recorded late or a changed Bill simply counts.

- Each month adds a sale the Ledgers called for beyond what was sold, and takes off a buy they
  called for beyond what was bought. What was bought beyond the month's call counts too, as when an
  expense after the buy turned the month into a sale, as far as it put the Holdings ahead: a buy
  that makes up for a missed one doesn't.
- A recorded sale was of the gain before it was of what is kept: all of it under Conservative, and
  under the others what was sold beyond the Ledgers' sale. Conservative also sells a gain by buying
  that much less. Each past month goes by the posture it closed under (`PastMonth`), or the one
  being planned with while it hasn't closed.
- Balances can be entered before the month begins, which the value history doesn't keep. Those
  count as that month's values.
- It is never more than the Holdings are ahead now, or were at the end of a month since in which
  every holding's value was entered. Unlike an estimate (`estimateHoldingValues`), that counts a
  trade recorded after a value entered the same day, which is how a recommended trade is made.
- Conservative doesn't sell it, though it sells any gain beyond it. Only a cash shortfall sells it,
  after any gain. While that sale is recommended, Reconcile and Investments have no note of what is
  kept or already held (`isShortfallSale`), since the sale can change both. Once it is recorded they
  say what is left. That is by design. With $300 kept, a $700 gain, a $700 buy the Ledgers call for
  and cash $600 short, Conservative sells $600 and no note mentions the $300. Once that is recorded
  the page says it stays invested, or is already held when every holding's value is entered. The
  worked figures still list what is already held, as a step of the planned trade.
- It takes the place of the Ledgers' next buy, under every posture (`buyAlreadyHeld`). In the
  example an $800 deposit puts $500 in cash and calls for a $300 buy: nothing is bought, and
  unallocated cash is $5,000 again. Otherwise each such Bill would turn more cash into
  investments no Ledger counts.
- It fills a buy only once every holding's value is entered for the month. An estimate can't show
  a sale that wasn't recorded, and would make the cash for that buy look unallocated. Until then
  the page shows the buy and says how much of it may already be held (`buyMayBeHeld`).
- It counts from January 2027 (`KEPT_SINCE`). Earlier sales were all recommended, so one with no
  recorded trade was most likely made. So a Bill paid in December 2026 from what its Ledger had
  invested can still lead Conservative to sell in January 2027, as it did before this rule.

**Known limits:**

- When a sale isn't recorded and the Holdings had a gain already, or rise before their next values
  are entered, up to that much of a real gain counts as kept. Under Conservative so does a rise
  between a recorded sale and a value entered later in the same month, since only the latest value
  is used: the page then says cash covered that much of the sale. Conservative leaves it unsold,
  and under every posture it can fill the next buy, which spends the gain and leaves that buy's
  cash unallocated. The Holdings are still worth what the Ledgers count.
- A gain Conservative sold by buying less is found from the month as it ended. When an unplanned
  expense follows the buy, or the gain was as large as the buy and a holding's value wasn't entered,
  Conservative can sell up to that much again, once, that month or the next.
- Under Conservative, money moved from one holding to another in a month the Ledgers call for a
  sale counts as selling the gain, up to what was moved, so that much of the gain stays unsold
  ([#1438](https://github.com/rmartz/personal-budget/issues/1438)).
- When an unplanned expense cancels a buy already made, or part of it, without turning the month
  into a sale, a gain Conservative sold after that buy isn't counted. Conservative can sell up to the
  expense's amount again, once, the next month
  ([#1439](https://github.com/rmartz/personal-budget/issues/1439)).
- Once a gain is sold in a month that still calls for a buy, a buy made earlier that month can be
  recommended again ([#1222](https://github.com/rmartz/personal-budget/issues/1222)).
- A buy that isn't recorded looks like a gain once an unplanned expense in the same month draws on
  it, so Conservative can sell it.
- A scheduled deposit still takes its part to invest out of unallocated cash until it counts, even
  where kept investments will fill that buy, so unallocated cash reads too low until then. So does
  a buy made early for one in a month they fill another.
