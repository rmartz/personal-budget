---
type: Guide
title: UX and Copy Guidelines
description: The rules the app's UI and copy follow — where each kind of text goes, page layout, copy style, level of detail, and how figures and states read. UI work and reviews follow this page.
resource: src/components
tags: [ux, copy, design, review]
---

# UX and Copy Guidelines

Every UI change and every review of one follows this page. It sits beside the UI rules in [`src/components/AGENTS.md`](../../src/components/AGENTS.md), which it links to rather than repeats:

- [User-Facing Text](../../src/components/AGENTS.md#user-facing-text): copy files, whole messages, button wording.
- [Hover Information](../../src/components/AGENTS.md#hover-information): how `InfoTooltip` shows and is cued.
- [Form Fields](../../src/components/AGENTS.md#form-fields): optional markers, field text size, `CurrencyInput`.

Where a rule here is already enforced by a lint rule, the rule is named and is the source of truth.

## Where text goes

Each kind of text has one job. Put information where the reader needs it, at the moment they need it.

### Labels and headings

Labels and headings name the thing.

- Headings use Title Case. Buttons use sentence case ("Create goal"). Button wording in copy files is checked by `local/button-label-wording`.
- Use the same word for a thing everywhere:
  - **Bills** for recurring costs. A Bill is on a Ledger, a Budget that writes its own dated payments on a cadence, and its payments are Expenses (#1291). **Expenses** for dated one-off spends recorded on a Ledger. Never use one word for the other (#1205). A card's statement is a "statement", not a bill.
    - The feature is called **Bills and Subscriptions**, so it is clear that subscriptions belong there too (#1418). Use the full name wherever it fits at a phone's width: page and section headings, browser titles, navigation and card links, and empty states ("No Bills or Subscriptions yet.").
    - Use the short name **Bills** where the full one would wrap, truncate or crowd: tabs, table headers, a parent in a breadcrumb, badges and figure labels. A heading that lists it with other concepts ("Budgets, Goals & Bills") is short too.
    - One record is always a **Bill**, never a "Subscription": "Add bill", "3 Bills".
    - Both names are in `BILLS_NAME_COPY` (`src/components/bills/copy.ts`). A link has one label at every width, so it never shows one name and is read out as the other.
  - **Reserves**.
  - **Closed** for Goals, not completed.
  - **Uncapped**.
  - **Carryover cap**.

### Page descriptions

Every page has a short description under its heading. It says what the page is for, not how to use it.

- Reconcile: "Where the money is, and where it should go."
- Bills and Subscriptions: "What your Ledgers pay on a schedule, such as rent or insurance."

A description never carries instructions for fixing something on another page. Prevent the mistake in the form where it happens instead (see [Get the UI right the first time](#figures-and-states)).

### Help text below an input

Help text covers what the user needs to fill the field in correctly _before_ saving: its format, what it affects and what a blank means.

- It is always visible.
- It is at most one sentence.
- If getting the field wrong causes a mistake, the explanation goes here and never in a tooltip.

### Hover tooltips

Tooltips (`InfoTooltip`, see [Hover Information](../../src/components/AGENTS.md#hover-information)) say where a figure comes from or how it is worked out, with optional depth.

- A tooltip is never needed to finish a task.
- It is succinct: one short line. A long tooltip is a UX smell that suggests the UI isn't intuitive. `local/max-tooltip-length` caps it at 120 characters.
- Give the source, not the engine.
- It sits on the figure it explains, not on the figure's label: "ETA" stays plain, and the date beside it carries the tooltip.

### Page notes

Page notes give outcomes and next actions ("Sell before you make the transfers below"). They say what to do, not how the app decided it.

### Collapsed sections

Collapsed sections ("Worked figures", "Advanced") hold calculations and power settings. They are collapsed by default and open automatically when something inside them is set, unless a line under the heading says what is set: the Bill dialog's stays collapsed over "Due Jan 1 · Paid from Thrift Checking" (`AdvancedSection`'s `summary`, #1349), and the Budget dialog's over "Weeks start on Monday" (#1307). An error inside always opens them.

## Page layout

- **Order.** Every page opens with a top-level executive summary: the outcome or state at a glance. Below it, content runs from the most used and most basic to the least used and most nuanced.
- **Card sizing.** Cards are sized to their content. Avoid pairing a small card beside a much larger one, which leaves empty space.
- **Consistency.** The same element (cards, rows, buttons, badges, amount columns) looks and behaves the same on every page.
- **Buttons highlight; links underline.** A button, including a link-style one (`variant="link"`), shows a background highlight on hover, as Edit and Delete do on Accounts. An underline on hover is only for a link that goes to another page.

## Copy style

- **Avoid unnecessary commas.** Commas break the reader's flow, so leave out any that grammar doesn't require. Rewrite a sentence that needs several commas so it flows directly.
- **Capitalise primary app concepts:** Accounts, Ledgers, Bills, Expenses, Investments, Budgets, Goals, Holdings, Primary account and the like. Use lower case only for the general meaning of the word, not the app concept.
- **Cash is never "free".** Cash no Ledger holds is "Not yet in a Ledger". When some of the cash left is [Ledger money not invested](../reconcile.md#ledger-money-not-invested), that line is "Left after Ledger cash" instead, since a Ledger counts that money already. What the deposits scheduled for Ledgers and that money leave of it is "Unallocated cash". Older copy that says "free" is [#1311](https://github.com/rmartz/personal-budget/issues/1311).
- **Mechanics first, details after (if at all).** "Every transfer goes to or from Alley Checking, your primary account." becomes "Every transfer goes to or from your Primary account (Alley Checking)". It may also drop the account name from the copy and show it only in a tooltip.
- **Never assume income or tell the user what to do.** The app doesn't know whether any income is on its way: the user may have just lost their job. State what the figures show, as in "$740 of the scheduled deposits isn't covered by your cash", not that the rest is still to come. The one exception is a conditional direction, which says what an action would do: "Deposit more to the Ledger to bring it back above $0".

## Level of detail

- Explain the item at hand and its effect on the user's money, not the system around it.
- Give one level of "why" on the page. Anything deeper goes in a tooltip or a collapsed section.
- Inferred defaults (the Primary account, "Chosen by Reconcile", estimated values) are labelled as inferred or estimated, and the user can override them.

## Figures and states

- **A figure reads positive in its normal case.** A subtracted amount shows a "−" before its label (screen readers hear "Less"), keeps its real sign and is never clamped. A negative amount means the abnormal direction, for example a Ledger's invested balance below zero. Use `WorkedFigureRow`'s `subtracted` prop (`src/components/reconcile/WorkedFigureRow/`).
- **Amounts look the same on every page.** A negative amount has a true minus sign (−), never a hyphen; [Code Conventions](../../src/AGENTS.md#code-conventions) says how to format one. Every figure is in the normal font with tabular numerals, so the digits of a column line up: `body` sets them for the whole app (`src/app/globals.css`), and a figure takes no font or numeral class of its own.
- **Round an approximate amount against the user.** Debts and expenses round up, and funds and income round down, so a rounded figure never makes them look better off than they are: Car Insurance at $650 every 6 months is "Avg. $109 a month". A whole amount stays as it is. `formatWholeCurrency` in `@/lib/formatters` takes `"cost"` or `"funds"` and rounds that way. A figure shown to the cent is exact and isn't rounded this way.
- **Bills are listed by average monthly cost,** highest first and then by name, on the Bills page and their Ledger's page. A Bill that is catching up goes by its average, not by what it is collecting. `compareMonthlyCost` in `@/lib/budgets/monthly-cost-order` sets the order, for display only (#1446).
- **A Bill's next due date shows its year only when it could be taken for one this year,** on the Bills page, its Ledger's page, its own and the Bill dialog's Advanced line. A day in the same year, or within 6 months, goes without ("Mar 3"); one further off has it ("Dec 3, 2027"). `formatCalendarDayNear` in `@/lib/dates` decides (#1346). Reconcile leaves the year out, since its page names the month, and payments and transactions always show it.
- **Colour:**
  - Red only for a negative Ledger balance.
  - Amber for warnings: an over-target Goal, a spend or a deposit's edit or delete that would take a Ledger's cash below zero, a Bill's next payment that would take its Ledger's cash below zero, a paid Bill still at its estimate on Reconcile ("Enter the actual amount", #1375), an Account's balance from before one of its Bills was marked Paid ("Out of date", #1384), or Reconcile's Cash gap, shown as a negative amber amount with its label in normal colour.
  - On a Goal's bar, light amber for the part spent ahead of its funding and the warning amber for what is also past its target. Funded spending stays pale blue, past the target too. The "spent ahead" label beside it stays neutral, and a Budget's bar shows spending ahead in grey (`Bar`'s `owedTone`).
  - Muted grey, never amber, for a spend that goes over a Budget or draws on a Ledger's Investments: a neutral note that gives the next step (`SpendOutcomeNote`). A Bill behind its pace stays neutral too.
  - Blue for a deposit and yellow for an expense in a Ledger's transactions, in the icon and a light tint across the row (#1456). Both are neutral: money out isn't a problem, so it is never red, and its yellow isn't the warning amber. A transfer, a move between cash and Investments, a starting balance and a setting change stay grey. The icon's shape, the type and the sign say the same, so colour is never the only sign. Another list of money in and out picks a tone with `moneyToneOf` and takes its colours from `MONEY_TONE_TEXT` and `MONEY_TONE_ROW` (`src/components/money-tone/money-tone.ts`), unless its rows hold amber or green text, which falls below WCAG AA on the tints.
  - Every second row of a table or list is very slightly darker, to help follow it across (#1455). The shade means nothing. It comes from `alternating-row` (`src/app/globals.css`); see [Rows](../../src/components/AGENTS.md#rows).
  - No green yet. A positive signal is planned in [#1182](https://github.com/rmartz/personal-budget/issues/1182).
- **Warn rather than refuse.**
- **Notes never move the form.** A note, warning or error under a field sits in a `NoteSlot` (`src/components/note-slot/`), which `GoalFormField` already uses: once shown it keeps its space, so a note that goes away doesn't pull the fields and buttons below up under the pointer. Put a note that depends on several fields after them, so it never moves a field the user is filling in. Dialogs are anchored to the top of the screen, not centred, so a note that appears only grows the dialog downward (pinned by `src/components/ui/dialog-anchor.spec.tsx`).
- **Get the UI right the first time.** Prevent mistakes in the form where they happen, never with fix-up instructions on another page.
- **The same action behaves the same everywhere.**
- **Optional amount fields:** when a blank means $0, show a grey 0.00 placeholder (`CurrencyInput`'s `emptyIsZero`). When a blank means "none", leave it blank and mark it "(optional)" (`FieldLabel`'s `optional` prop). See [Form Fields](../../src/components/AGENTS.md#form-fields).
- **Projections are conservative.** Subtract known future draws; never dilute them across history.
- **URL paths name the resource shown** (months as `yyyy/mm`). Query params are only for filters and view state.

## Enforcement

Following the [recurrence ladder](../../AGENTS.md#preventing-recurrence):

- `local/max-tooltip-length` caps an `InfoTooltip`'s text at 120 characters (#1218).
- `Button`'s `link` variant highlights on hover, and `no-restricted-syntax` blocks `hover:underline` in a button's `className` (#1212).
- `no-restricted-syntax` blocks a row's own `hover:bg-…`, so every row's shade and hover come from `alternating-row` and `hoverable-row` (#1455).
- `no-restricted-syntax` blocks a number formatter made outside `src/lib/formatters.ts`, and any monospace or numeral class, since `body` sets the one numeral style (#1256).
- `formatWholeCurrency` doesn't compile without `"cost"` or `"funds"`, so an approximate amount always has a rounding direction (#1349).
- A check that flags lower-case primary-concept words in copy files is planned for a later PR.

When it lands, this page will name it, as it does for the rules already enforced. The comma and mechanics-first rules need judgment, so they stay prose here and are checked by the [persona audit](persona-audit.md).

## Open questions

- **Multi-word concepts.** "Primary account" capitalises only its first word. It is not yet settled whether other multi-word terms ("Carryover cap", "Cash gap", "Worked figures") are concepts that keep their capital mid-sentence, or only when they label something.
- **The concept list.** The list of primary concepts ends "and the like". The planned capitalisation check will need a closed list, which that PR should settle with the owner.
- **Reconcile's description and the comma rule.** The owner named "Where the money is, and where it should go." as a good page description. Its comma may be one the comma rule would drop. It stays as written until the owner decides.
- **Terms in running text.** Whether Reserves, Closed and Uncapped are capitalised in running text, or only where they label a state, is not stated.
