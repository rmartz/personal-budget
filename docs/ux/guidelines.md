---
type: Guide
title: UX and Copy Guidelines
description: The rules the app's UI and copy follow — where each kind of text goes, page layout, copy style, level of detail, and how figures and states read. UI work and reviews follow this page.
resource: src/components
tags: [ux, copy, design, review]
---

# UX and Copy Guidelines

Every UI change and every review of one follows this page. It sits beside the rules in [`AGENTS.md`](../../AGENTS.md), which it links to rather than repeats:

- [User-Facing Text](../../AGENTS.md#user-facing-text): copy files, whole messages, button wording.
- [Hover Information](../../AGENTS.md#hover-information): how `InfoTooltip` shows and is cued.
- [Form Fields](../../AGENTS.md#form-fields): optional markers, field text size, `CurrencyInput`.

Where a rule here is already enforced by a lint rule, the rule is named and is the source of truth.

## Where text goes

Each kind of text has one job. Put information where the reader needs it, at the moment they need it.

### Labels and headings

Labels and headings name the thing.

- Headings use Title Case. Buttons use sentence case ("Create goal"). Button wording in copy files is checked by `local/button-label-wording`.
- Use the same word for a thing everywhere:
  - **Expenses**, not Bills. Use "bill" only for a statement arriving.
  - **Reserves**.
  - **Closed** for Goals, not completed.
  - **Uncapped**.
  - **Carryover cap**.

### Page descriptions

Every page has a short description under its heading. It says what the page is for, not how to use it.

- Reconcile: "Where the money is, and where it should go."
- Expenses: "Predictable costs such as rent or a membership."

A description never carries instructions for fixing something on another page. Prevent the mistake in the form where it happens instead (see [Get the UI right the first time](#figures-and-states)).

### Help text below an input

Help text covers what the user needs to fill the field in correctly _before_ saving: its format, what it affects and what a blank means.

- It is always visible.
- It is at most one sentence.
- If getting the field wrong causes a mistake, the explanation goes here and never in a tooltip.

### Hover tooltips

Tooltips (`InfoTooltip`, see [Hover Information](../../AGENTS.md#hover-information)) say where a figure comes from or how it is worked out, with optional depth.

- A tooltip is never needed to finish a task.
- It is succinct: one or two short sentences. A long tooltip is a UX smell that suggests the UI isn't intuitive.
- Give the source, not the engine.

### Page notes

Page notes give outcomes and next actions ("Sell before you make the transfers below"). They say what to do, not how the app decided it.

### Collapsed sections

Collapsed sections ("Worked figures", "Advanced") hold calculations and power settings. They are collapsed by default and open automatically when something inside them is set.

## Page layout

- **Order.** Every page opens with a top-level executive summary: the outcome or state at a glance. Below it, content runs from the most used and most basic to the least used and most nuanced.
- **Card sizing.** Cards are sized to their content. Avoid pairing a small card beside a much larger one, which leaves empty space.
- **Consistency.** The same element (cards, rows, buttons, badges, amount columns) looks and behaves the same on every page.

## Copy style

- **Avoid unnecessary commas.** Commas break the reader's flow, so leave out any that grammar doesn't require. Rewrite a sentence that needs several commas so it flows directly.
- **Capitalise primary app concepts:** Accounts, Ledgers, Expenses, Investments, Budgets, Goals, Holdings, Primary account and the like. Use lower case only for the general meaning of the word, not the app concept.
- **Mechanics first, details after (if at all).** "Every transfer goes to or from Alley Checking, your primary account." becomes "Every transfer goes to or from your Primary account (Alley Checking)". It may also drop the account name from the copy and show it only in a tooltip.

## Level of detail

- Explain the item at hand and its effect on the user's money, not the system around it.
- Give one level of "why" on the page. Anything deeper goes in a tooltip or a collapsed section.
- Inferred defaults (the Primary account, "Chosen by Reconcile", estimated values) are labelled as inferred or estimated, and the user can override them.

## Figures and states

- **A figure reads positive in its normal case.** A subtracted amount shows a "−" before its label (screen readers hear "Less"), keeps its real sign and is never clamped. A negative amount means the abnormal direction, for example a card refund leaving a credit balance. Use `WorkedFigureRow`'s `subtracted` prop (`src/components/reconcile/WorkedFigureRow/`).
- **Colour:**
  - Red only for a negative Ledger balance.
  - Amber for warnings: an over-target Goal, or Reconcile's Cash gap, shown as a negative amber amount with its label in normal colour.
  - No green yet. A positive signal is planned in [#1182](https://github.com/rmartz/personal-budget/issues/1182).
- **Warn rather than refuse.**
- **Get the UI right the first time.** Prevent mistakes in the form where they happen, never with fix-up instructions on another page.
- **The same action behaves the same everywhere.**
- **Optional amount fields:** when a blank means $0, show a grey 0.00 placeholder (`CurrencyInput`'s `emptyIsZero`). When a blank means "none", leave it blank and mark it "(optional)" (`FieldLabel`'s `optional` prop). See [Form Fields](../../AGENTS.md#form-fields).
- **Projections are conservative.** Subtract known future draws; never dilute them across history.
- **URL paths name the resource shown** (months as `yyyy/mm`). Query params are only for filters and view state.

## Enforcement

Following the [recurrence ladder](../../AGENTS.md#preventing-recurrence), two checks are planned for a later PR:

- A lint rule capping tooltip copy length in copy files, at about 120 characters.
- A check that flags lower-case primary-concept words in copy files.

When they land, this page will name them, as it does for the rules already enforced. The comma and mechanics-first rules need judgment, so they stay prose here and are checked by the [persona audit](persona-audit.md).

### Known violations

Existing copy that breaks this page, for the copy-fix PR to change:

- **Expenses' page description** goes on to say "Credit cards go on the Accounts page instead: if an expense stands in for a card's bill, add the card there and delete the expense." That is a cross-page fix-up instruction. Drop it or shorten it (`src/components/expenses/ExpensesView/ExpensesView.copy.ts`, `tagline`).

## Open questions

- **Multi-word concepts.** "Primary account" capitalises only its first word. It is not yet settled whether other multi-word terms ("Carryover cap", "Cash gap", "Worked figures") are concepts that keep their capital mid-sentence, or only when they label something.
- **The concept list.** The list of primary concepts ends "and the like". The planned capitalisation check will need a closed list, which that PR should settle with the owner.
- **Reconcile's description and the comma rule.** The owner named "Where the money is, and where it should go." as a good page description. Its comma may be one the comma rule would drop. Whether it stays as written is for the copy-fix PR to settle.
- **Terms in running text.** Whether Reserves, Closed and Uncapped are capitalised in running text, or only where they label a state, is not stated.
