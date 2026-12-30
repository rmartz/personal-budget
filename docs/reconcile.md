---
type: Reference
title: What Reconcile is for, and what it counts as unallocated
description: The goal every change to Reconcile must keep (enter balances and upcoming Bills once a month, follow the recommendations and walk away), what "unallocated cash" means, and why a Ledger deposit dated after the balances stays scheduled until they are entered again.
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
in the accounts covers, in order: Bills and Reserves, the Ledgers' cash, the deposits scheduled for
Ledgers, then a recommended buy. What is left is **unallocated cash**, never "free"
([Copy style](ux/guidelines.md#copy-style)).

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
