---
type: Reference
title: What Reconcile is for, and what it counts as unallocated
description: The goal every change to Reconcile must keep (enter balances and upcoming Bills once a month, follow the recommendations and walk away), what "unallocated cash" means, which Bills due just before and after the month it holds, and why a Ledger deposit dated after the balances stays scheduled until they are entered again.
resource: src/lib/reconciliation/
tags:
  [
    reconcile,
    reconciliation,
    unallocated cash,
    scheduled deposits,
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
in the accounts covers, in order: Bills and Reserves, the Ledgers' cash, what the Bills just
outside the month still need, the deposits scheduled for Ledgers, then a recommended buy. What is
left is **unallocated cash**, never "free" ([Copy style](ux/guidelines.md#copy-style)).

How Bills are held and when they count as paid is in the
[database schema](database-schema.md) ("Holding cash for Bills" and "Which Bills count as paid").

## Bills just outside the month

A Bill due on the 1st can be taken before the user next reconciles, so a month holds more than its
own Bills (`nearbyBillPayments`, #1360):

- those due in the **first 5 days of the next month** (`lastNearbyDay`);
- in a month opened before it starts, those due **from the day the balances were entered** (the
  oldest, `oldestEntryDay`) up to the 1st. Later balances drop them, since they are then without
  that money. One the paying account's own balance is already without counts as paid.

Each is on the account that pays it, listed apart from the month's own, with the same Paid box. One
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
  shown as invested, and this month sells nothing for it. Only what is left is "still to come"
  (`nearbyBillsResult`).
- A payment that counts as paid takes its Ledger's cash first, since that money has already left,
  but never what covers an early Bill.
- A month short of cash takes the gap from the Ledgers' cash first, what they hold for these
  payments included, so Savings is never drawn on for a Bill of the next month (`leaveInLedgers`).
- It can lower or remove a buy. **It never causes a sale or a shortfall.** So the Ledgers' figures
  leave it out, whether or not it has posted (`getMonthLedgerFigures`): counted there, a Bill its
  Ledger can't cover would sell investments the day it posted.
- A scheduled deposit that pays for one is counted with the Bill, not as scheduled too.
- The next month counts the payment as its own, by the usual rules, and this month's marks and
  holds don't reach it. So it is held or paid once there.
- Bill payments are written far enough ahead for next month's plan (`billHorizon`).
- A closed month keeps them in `nearbyExpenses`. One closed before #1360 has none.

**Known limits**

- A Bill due just before the month that clears late isn't held once every balance is entered after
  its due day, and it has no Paid box to correct that (#1373). Its cash then reads as unallocated.
  If the user had marked it not paid against the paying account's balance, entering another
  account's again can drop that mark too.
- With one of the balances' entry days unknown, a Bill due before the month is held only until its
  due day.
- **The next month can overstate what is unallocated** (#1368). When this month's buy is made
  smaller to keep the cash for a Bill, the holdings end the month behind what the Ledgers count as
  invested. The next month, Balanced and Conservative ignore that and recommend the Ledger's whole
  sale for the Bill. For example, $4,500 deposited with a $500 cap, a $2,000 Bill due on the 1st
  and $5,000 in the accounts: this month buys $3,000 instead of $4,000, and the next recommends
  selling $1,500 where $500 is enough, showing $1,500 as unallocated where only $500 is.
- The part of a scheduled deposit over the cap stays scheduled beside the Bill, so what is
  unallocated can be understated.

## Deposits scheduled for Ledgers

A deposit counts as Ledger cash only if it is dated **on or before the day the balances were
entered**. A later one can't be in those balances, so it stays "Scheduled for Ledgers", even after
its date, until newer balances are entered. With different entry days the oldest decides
(`oldestEntryDay`), since nothing says which account a deposit goes into. If any balance's day
isn't known, a deposit counts from its own date.

- Every deposit through the month's end is scheduled, with the part over a cash cap, which is to
  invest. For a month opened early that includes those dated before it starts. In an overspent
  Ledger only what goes above $0 counts (`ledgerCounts`).
- They come off the cash no Ledger holds yet, never below $0. The rest is "still to come from
  income".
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
are entered again. If that is only in the next month, Balanced and Conservative never recommend it
and the money reads as unallocated, as it did before for a user who didn't look again.
[#1368](https://github.com/rmartz/personal-budget/issues/1368) is to settle both. Money assigned on
the entry day counts at once.

**Known limit ([#1369](https://github.com/rmartz/personal-budget/issues/1369)):** an expense or a
transfer between Ledgers dated after the balances can still change the unallocated cash when its
date comes. **Conservative understates it** while a gain covers what is scheduled to invest: it keeps
that gain and the deposit's cash too, since the gain may be a buy that wasn't recorded.
