---
type: Reference
title: What Reconcile is for, and what it counts as unallocated
description: The goal every change to Reconcile must keep (enter balances and upcoming Bills once a month, follow the recommendations and walk away), what "unallocated cash" means, which Bills due just before and after the month it holds, why a Ledger deposit dated after the balances stays scheduled until they are entered again, and what happens when the Holdings are worth less than the Ledgers have invested.
resource: src/lib/reconciliation/
tags:
  [
    reconcile,
    reconciliation,
    unallocated cash,
    scheduled deposits,
    ledger money not invested,
    market drop,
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
in the accounts covers, in order: Bills, credit cards and Reserves, the Ledgers' cash, what the
Bills just outside the month still need, the deposits scheduled for Ledgers, a recommended buy, then
the Ledgers' money not invested. What is left is **unallocated cash**, never "free"
([Copy style](ux/guidelines.md#copy-style)).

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
[database schema](database-schema.md) ("Holding cash for Bills", "Which Bills count as paid" and
"When a paid Bill's cash is freed").

## Bills just outside the month

A Bill due on the 1st can be taken before the user next reconciles, so a month holds more than its
own Bills (`nearbyBillPayments`, #1360):

- those due in the **first 5 days of the next month** (`lastNearbyDay`);
- in a month opened before it starts, those due **from the day the balances were entered** (the
  oldest, `oldestEntryDay`) up to the 1st. Later balances drop them, since they are then without
  that money. One the paying account's own balance is already without counts as paid.

Each is on the account that pays it, listed apart from the month's own, with the same Paid box: one
marked paid stays held until that account's balance is entered again or confirmed (#1384). One
charged to a credit card is never held. Holding one never changes which account is inferred as
Primary (`inferredPrimaryId`). With no Everyday account, Primary can still change when a buy is
smaller or a payment has already left, since those change the cash itself.

- **One due before the month comes before the month's own Bills**, as far as its Ledger's cash
  covers it on its due day (`coverEarlyBills`). That part is held in full, and the Ledgers' figures
  count it as spent, posted or not, so a later Bill can't take its money. The later Bill is then
  the one that can cause a sale or a shortfall, and in a month short of cash the account paying the
  early one gives its money up last (`keepBalances`). For example, a Ledger and the accounts hold
  $2,000 on December 28, with $1,500 Bills due on December 30 and January 20: the first is held in
  full and January is $1,000 short.
- The rest of an early Bill, and all of one due after the month, goes by the points below.
- What the Bill's Ledger holds moves to Everyday with it, so no total changes (`nearbyClaims`).
- What the Ledger hasn't collected yet comes from the cash no Ledger holds, after any trade and
  down to $0 (`holdNearbyBills`). Of the rest, what the Ledger has invested over its cash cap is
  shown as invested, and this month sells nothing for it. Only what is left isn't covered
  (`notCovered`, `nearbyBillsResult`).
- A payment that counts as paid takes its Ledger's cash first, since that money has already left,
  but never what covers an early Bill. One still held after it was marked paid (`isHeld`) goes
  first too, so entering its account's balance without that money takes no other Bill's Ledger cash
  while the accounts cover them all.
- A month short of cash takes the gap from the Ledgers' cash first, what they hold for these
  payments included, so Savings is never drawn on for a Bill of the next month (`leaveInLedgers`).
- It can lower or remove a buy. **What its Ledger lacks never causes a sale or a shortfall while
  unallocated cash covers it**, Paid or not, before and after its money leaves. Where that cash
  doesn't cover it, nothing is sold while the Bill is still held. Once it counts as paid and its
  account's balance is without the money, the accounts really are short, so the part that wasn't
  covered is sold for, or is a cash gap. For example, $2,000 of Rent from a Ledger with $500 in
  cash, with $600 unallocated: nothing is sold until the Rent has left, then $900 is.
- So the Ledgers' figures leave that part out, whether or not it has posted
  (`getMonthLedgerFigures`): counted there, a Bill its Ledger can't cover would sell investments the
  day it posted. A buy it lowers leaves the Holdings behind the Ledgers, so the next month sells that
  much less for the Bill ([Ledger money not invested](#ledger-money-not-invested)).
- A scheduled deposit that pays for one is counted with the Bill, not as scheduled too.
- The next month counts the payment as its own, by the usual rules, and this month's marks and
  holds don't reach it. So it is held or paid once there.
- Bill payments are written far enough ahead for next month's plan (`billHorizon`).
- A closed month keeps them in `nearbyExpenses`. One closed before #1360 has none.

**Known limits**

- Two sales can still be recommended while unallocated cash could cover the Bill, both after one due
  before the month ([#1432](https://github.com/rmartz/personal-budget/issues/1432)):
  - It takes its Ledger's cash, so the Ledger sells for its next Bill, one of the month's own. That
    shows from the day the month is opened, not only once the early Bill has left.
  - Once every balance is entered after its due day, the month before counts what its Ledger had
    invested as spent on it. The Holdings then look ahead by that much, and Conservative sells it.
- A Bill due just before the month that clears late isn't held once every balance is entered after
  its due day, and it has no Paid box to correct that (#1373). Its cash then reads as unallocated.
  If the user had marked it not paid against the paying account's balance, entering another
  account's again can drop that mark too.
- With one of the balances' entry days unknown, a Bill due before the month is held only until its
  due day.
- When a scheduled deposit takes its Ledger over its cash cap, the part over the cap stays
  scheduled beside the Bill, so what is unallocated can be understated.
- After a market drop, the money a Bill due just after the month will take from its Ledger's
  Investments still counts as [not invested](#ledger-money-not-invested) (#1394). So Aggressive can
  buy what the next month sells again for that Bill, and what is unallocated is understated, never
  overstated.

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
  (`enteredEarlier`), so the page switches as a balance is typed (`countsOnEntryDay`).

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
  as the cash goes once the Bills just outside the month and the scheduled deposits have theirs. It
  never causes a sale, a transfer or a cash gap.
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
