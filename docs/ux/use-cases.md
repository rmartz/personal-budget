---
type: Reference
title: UX Audit Use Cases
description: The ten tasks a UX audit walks through in the running app, each with its goal, starting state and success criteria.
tags: [ux, audit, use-cases]
---

# UX Audit Use Cases

The tasks a UX audit walks through, such as the [persona audit](persona-audit.md). Each one is judged against the [UX and Copy Guidelines](guidelines.md). Starting states use the [local test users](../staging-test-accounts.md#local-test-users): **Start empty** for a new user, **Start with sample data** for everything else.

Tap counts start on the Dashboard (`/dashboard`), signed in as the test user. A tap is a navigation or action tap: a link, a menu or a button such as Save. Filling in a form (tapping into a field, picking an option, typing) doesn't count.

## 1. First setup

- **Goal:** set up Accounts, Ledgers, a Budget and a Goal.
- **Start:** an empty user (**Start empty**).
- **Success:** the user creates at least one Account, a Ledger, a Budget and a Goal without outside help, and the app shows them where the money stands.

## 2. Log a spend on a phone

- **Goal:** record a dated spend on a Ledger while out, not a recurring Expense: $12 of parking from the Car Maintenance Ledger's Parking Budget. The two currently share the name Expense; [#1205](https://github.com/rmartz/personal-budget/issues/1205) is the open decision on naming them apart.
- **Start:** sample data, on a phone-sized screen (375 px wide), on the Dashboard.
- **Success:** the spend is recorded on Car Maintenance against its Parking Budget in at most 5 taps from the Dashboard, with no zoom on focus, and its effect on the Ledger shows straight away.

## 3. Month-end close

- **Goal:** enter balances, read Reconcile, make the transfers and record trades.
- **Start:** sample data, where the current month is only partly entered.
- **Success:** the user enters every missing balance, understands what Reconcile asks them to do, can tell which transfers and trades to make and records the trades.

## 4. A credit card statement arrives

- **Goal:** record the card's bill and see how it is paid.
- **Start:** sample data, which has two credit cards.
- **Success:** the user reaches the place they expect to enter the statement in at most 3 taps from the Dashboard and enters it. The app then shows which Account pays it and when.

## 5. Save for a purchase, then buy it

- **Goal:** create a Goal, fund it, then record the purchase from the Goal.
- **Start:** sample data.
- **Success:** the Goal shows its progress and expected date, the purchase is recorded from the Goal and the Goal closes (or stays open for a partial purchase) as the user meant.

## 6. Overspend a Budget

- **Goal:** spend more than a Budget allows and understand the result.
- **Start:** sample data.
- **Success:** the app warns rather than refuses, the overspend shows in the right tone (red only for a negative Ledger balance) and the user knows what to do next.

## 7. A Cash gap month

- **Goal:** close a month whose checking balance is too low.
- **Start:** sample data, entering a low checking balance on Reconcile.
- **Success:** the Cash gap shows as a negative amber amount with its label in normal colour, and the page note says what to do about it.

## 8. A sell month with Holdings settling through different Accounts

- **Goal:** follow a month where Reconcile sells, with each Holding settling into its own Account.
- **Start:** sample data. No sample Holding settles through its own Account, so first edit two Holdings on Investments to settle through different Accounts ("Settles through"). Then enter holding balances totalling $2,750 on Reconcile, which puts Investments ahead.
- **Success:** the user can tell how much to sell from each Holding, into which Account, and in what order relative to the transfers.

## 9. Change targets, or delete an Account that pays Expenses

- **Goal:** change a Goal or allocation target, or delete an Account that Expenses are paid from.
- **Start:** sample data.
- **Success:** the change takes effect where the user expects. Deleting a paying Account tells them what happens to its Expenses before they confirm, and nothing is left pointing at a missing Account.

## 10. Review last month and a Goal's history

- **Goal:** look back at last month and at how a Goal was funded.
- **Start:** sample data, which has a closed month and a year of Expense history.
- **Success:** the user reaches last month's Reconcile in at most 3 taps from the Dashboard, reads it as fixed history and follows a Goal's deposits and purchases over time.

## Open questions

- **Tap counting.** What counts as a tap, and the 3-tap limits for use cases 4 and 10, are proposed defaults not yet confirmed by the owner. Use case 2's 5 taps came from the owner.
- **Use case 9's target.** "Takes effect where the user expects" stays qualitative: it is about where a change shows, not how far away it is.
- **An everyday spend for use case 2.** No sample Ledger fits an everyday spend such as groceries or coffee, so use case 2 uses parking. A follow-up could seed an everyday-spending Ledger with a Budget.
- **Use case 8's starting state.** It needs setup by hand. Seeding a Holding that settles through its own Account would let the audit start from sample data directly.
