# UI Components

Directives for React components and everything a user sees. Pages under `src/app/` follow
them too (see [`src/app/AGENTS.md`](../app/AGENTS.md)). The general code rules in
[`src/AGENTS.md`](../AGENTS.md) apply as well. UI work and reviews of it follow
[`docs/ux/guidelines.md`](../../docs/ux/guidelines.md): where each kind of text goes (labels,
page descriptions, help text, tooltips, page notes, collapsed sections), page layout, copy
style, level of detail, and how figures and states read. It builds on the User-Facing Text,
Hover Information and Form Fields rules here rather than repeating them.

## Framework

- Next.js with App Router (not Pages Router).
- UI components: ShadCN UI. Do not install other component libraries.
- Styling: Tailwind CSS (comes with ShadCN). No CSS modules or styled-components.
- `"use client"` directive required on all React client components (Next.js App Router).
- React hooks must be called unconditionally — hooks before any early returns.

## Component Folders

Under `src/components/` (except ShadCN's `ui/`), each component lives in a folder of its own
name inside its domain, and its files keep the component's name:

```
savings-goals/SavingsGoalListItem/
  index.ts                          # barrel: import from @/components/savings-goals/SavingsGoalListItem
  SavingsGoalListItem.tsx
  SavingsGoalListItem.copy.ts       # when it has user-facing strings
  SavingsGoalListItem.stories.tsx
  SavingsGoalListItem.spec.tsx      # or SavingsGoalListItem-tests/ when split
```

- Every `.tsx` under `src/components/` other than a story or spec counts as a component or part
  of one: a module with no JSX is a `.ts`. A `.tsx` is a component's primary file when its name
  matches its folder's (`Foo/Foo.tsx`). Any other `.tsx` inside that folder (`FooView.tsx`,
  `FooContainer.tsx`, a sub-component only `Foo` uses) is one of `Foo`'s parts and needs no
  folder of its own; its tests and stories go in `Foo`'s spec and stories. A sub-component that
  other components use gets its own folder. By convention a component folder sits inside its
  domain folder, even when the domain holds one component
  (`info-tooltip/InfoTooltip/InfoTooltip.tsx`); the rules don't check this. Non-component
  modules (`.ts` helpers, a domain's shared `copy.ts`) stay where they are.
- Two rules enforce this. `local/component-folder` requires a component `.tsx` to sit in a
  component folder. `local/component-companions` requires a primary file to have `index.ts`,
  `Foo.stories.tsx`, and `Foo.spec.tsx` or `Foo-tests/` beside it. A component that genuinely
  can't have one of these (a context provider with nothing to render, say) turns
  `local/component-companions` off for its file in `eslint-rules/conventions.ts`, with the
  reason. Never disable either rule inline: the allowlist spec fails on an inline
  `eslint-disable` that names either rule.
- **Move on touch.** Components from before the folder layout are listed in
  `eslint-rules/component-folder-allowlist.ts`, which lets them stay where they are. The list
  only shrinks, and the move is done when it is empty:
  - A PR that **substantially changes a listed component** moves it into its folder (with its
    View and other parts, copy, stories and specs), adds its `index.ts`, updates its imports,
    and deletes its entries (one per moved `.tsx`) from the allowlist. A one-line incidental
    edit doesn't have to move it.
  - A **new component** goes straight into its own folder; never add it to the allowlist. The
    `Lint` CI job fails a PR that adds an entry, and the allowlist spec fails when a listed
    file has moved or been deleted.

## Component Structure

- A component file contains its primary component and props interface. A sub-component may be
  co-located in the same file if it owns no hooks, state, effects, or context, and is used only
  by the parent component in that file — e.g., a context wrapper, structural template, or props
  alias. A sub-component must be in its own file when any of these are true: it owns hooks,
  state, effects, or context; it is referenced from multiple parents; or it is substantial
  enough to warrant its own stories or tests (e.g., list items, row components, panels, form
  sections).
- Props are an explicitly named interface scoped to the component (`interface UserListProps`),
  never inline in the signature or a bare `Props` (`local/component-props-interface`).
- Components should have a single JSX return statement. Invalid states should be prevented by
  the type system or guarded against by the calling component. An early `return null` can be
  acceptable if the invalid state is infeasible for the parent component to detect, but the
  component itself should be returned as a single JSX block.
- A view that renders a whole page (`DashboardView`, `ReconcileView`) follows
  [Page Width](../app/AGENTS.md#page-width).
- **Presentational views**: components extracted for testability use the `{Component}View`
  suffix.

## JSX

- **No imperative logic inside JSX.** Imperative logic means anything that requires a statement
  rather than an expression: `const`/`let` declarations, `if`/`switch` blocks, loops, or any
  sequence of statements that produces a result through side effects. All such logic must live
  in the component body before the `return` statement, or be extracted into a child component.
  Expressions of any complexity are permitted directly in JSX — ternaries, logical operators
  (`&&`, `||`, `??`), method chains (`.map()`, `.filter()`, `.find()`), nested function calls,
  and template literals are all fine as long as they form a single expression with no
  intermediate bindings. Multi-statement callback functions passed as JSX props (e.g.
  `onChange={(e) => { setValue(e.target.value); setError(undefined); }}`) are permitted — the
  prohibition targets imperative logic in JSX structure, not callback bodies.
- A capitalized function that returns JSX is a component: render it as `<Name />`, never call
  it as `Name()` (that runs its hooks in the caller), and give it one props object
  (`local/no-capitalized-jsx-helper`). A render helper is camelCase (`renderRow`).
- Never name a component, helper or JSX value in SCREAMING_CASE (`local/no-screaming-case-jsx`).

## User-Facing Text

- Keep every user-facing string in a co-located copy file (`ComponentName.copy.ts`, or a
  domain's `copy.ts`), ready for internationalization (i18n). `local/no-inline-ui-strings`
  blocks words written inline in a `src/` `.tsx`: JSX text, string literals rendered as
  children (through `?:` and `&&` too), and literals in user-facing props (`aria-label`, `alt`,
  `label`, `placeholder`, `title` and the like). Punctuation, digits and spacing are fine, and
  stories, specs, fixtures and ShadCN's `ui/` are exempt. The rule can't follow a string
  through a variable, so don't route one around it that way.
- **Write each message whole.** A string with values in it is one copy function that takes them
  as named parameters and returns the whole sentence:
  `` freeHint: ({ amount }: { amount: string }) => `Up to ${amount} is free.` ``. Never
  assemble a sentence from copy fragments in a component, since word order changes between
  languages. `local/no-assembled-copy` blocks a copy value joined to other text with `+`, or
  placed in a template literal beside other words or values. It recognizes copy by its `*_COPY`
  name (or the `COPY` alias), so keep that name on import and don't copy a value into a
  variable to join it. Give a plural its own function or a `count` parameter that picks the
  whole sentence (`` ({ count }) => count === 1 ? "1 ledger" : `${String(count)} ledgers` ``),
  so it can map to ICU plural rules later. Older copy functions take positional parameters;
  there is no need to rewrite them until they change.
- Each export of a copy file is an `as const` object named `{SCOPE}_COPY` (e.g.,
  `HOME_PAGE_COPY`, `USER_PROFILE_COPY`; `local/copy-file-exports`). A component's own
  `Component.copy.ts` has one, and a domain's shared `copy.ts` has one per component.
- An empty required field's error is `FORM_ERRORS_COPY.requiredField({ field })`
  (`@/lib/form-errors.copy`), named by the label the field shows ("Name is required."), or by a
  plain noun for it where the label isn't one ("Each month" → "Monthly amount"). A copy file
  that writes "… is required." itself is ESLint-blocked (`no-restricted-syntax`,
  `copyFileNoRestrictedSyntax`). The block covers copy files only, since code elsewhere has
  developer errors worded that way; a component's own copy belongs in a copy file anyway
  (`local/no-inline-ui-strings`). Keep the more specific messages, such as a range or a format,
  for a field that has a value.
- Label actions in words: "Add deposit", never "+ Deposit", a bare "+" or "New goal". Text that
  starts with "+" and a word, or is only "+", is blocked in copy files and in JSX. Button
  labels are sentence case ("Create goal"); Title Case is for headings. In a copy file, a button
  label (a `…Button`, `…Cta` or `action…` key) that starts with "New" or capitalizes a later
  word is blocked too (`local/button-label-wording`; a proper noun such as "Google" goes in the
  rule's `PROPER_NOUNS`). The rule can't follow a label through a variable, so keep labels in
  copy files.

## Hover Information

- Show every piece of hover-only information with `InfoTooltip` (`src/components/info-tooltip/`).
  The ShadCN `Tooltip` parts in `src/components/ui/tooltip.tsx` are the primitive behind it;
  don't use them directly for information (importing them outside `info-tooltip/` is
  ESLint-blocked).
- Keep it to one short line that gives the source: `local/max-tooltip-length` caps an
  `InfoTooltip` label at 120 characters, following it into its copy file (an interpolated value
  counts as 8). It can't follow a label that comes from a hook, a prop or a property of a
  computed object, so keep labels in copy files.
- It must show immediately: no hover delay. It also opens on keyboard focus, and on tap for
  touch screens, which have no hover.
- It must always have a visible cue that more information is available. `InfoTooltip` gives its
  text a dotted underline and an info icon; don't restyle that away.
- A warning icon is itself the cue. For a warning, use `InfoTooltip`'s `variant="warning"`,
  which shows the warning triangle in the warning colour in place of the info icon. Never pair a
  hazard icon with the info icon (a hazard icon inside `InfoTooltip` is ESLint-blocked).
- Never use a bare `title` attribute for information (ESLint-blocked on DOM elements). It shows
  only after a delay, has no visual cue, and never appears on touch screens.
- An icon-only button names its action with `aria-label`; that is a label, not hover
  information, and needs no tooltip.

## Rows

- Give each record's row in a table, or in a list divided by lines, `alternating-row`, and
  `hoverable-row` too when the row opens something or shows its actions on hover (both in
  `src/app/globals.css`, #1455). A row's own `hover:bg-…` is ESLint-blocked
  (`no-restricted-syntax`). Headings, month
  headings, starting balances, setting changes and empty states don't take it, so they aren't
  counted. Put it on the `<li>` or `<tr>` itself, a direct child of the list, or on a `<tbody>`
  that is one record.
- Whatever must hide what is under it in a row (a pinned cell, a floating panel) takes
  `bg-(--row-bg)`, the row's opaque colour, never `bg-card` with a tint. A part that can also
  sit outside such a row takes `bg-[var(--row-bg,var(--card))]`. A row with a colour of its own,
  or one that sits on the page rather than in a card, sets `--row-color`.
- The rows are opaque, so a card whose last row reaches its bottom edge needs
  `overflow-hidden`, or the row covers its rounded corners.
- A Dashboard card's short list stays plain: the whole card is one link with one hover colour.
  So do worked figures that add up to a total, which aren't records.

## Row Actions on Touch Screens

- A list row with Edit or Delete lets a touch screen swipe them: wrap the row in `SwipeReveal`
  (`src/components/swipe-reveal/`), which reveals full-height buttons on a left swipe, keeps
  one gesture handler for every list, and leaves vertical scrolling alone. Build its actions
  with `editDeleteActions`, so every list labels and orders them alike, and keep one open row
  per list with `useSwipeOpenRow`.
- The swipe buttons are a pointer shortcut, hidden from the keyboard and screen readers. Keep
  the row's own controls for the same actions (its "…" menu button, or its Edit and Delete
  buttons) and hide them on touch screens with `HIDDEN_ON_TOUCH_SCREENS`, which keeps them in
  the tab order and shows them on keyboard focus. Put it on each button: on a plain element
  around them, which lint refuses, a focused button stays hidden. Don't add a menu a row didn't
  have. A row's other actions, such as Update balance, stay on the row. Delete always asks
  first, by its button or its swipe.
- A table row swipes with `SwipeRevealRow` (`src/components/swipe-reveal/SwipeRevealRow/`) in
  place of its `<tr>`: it slides the cells and adds a last, zero-width cell for the buttons, so
  select a row's own last cell by what it holds, never `td:last-child`. The table's box must
  clip what slides past its left edge: `overflow-hidden`, as a `Card` has, or a left-only
  `clip-path` where the buttons' focus rings must show, as in `HoldingHistoryTable`. A table
  wider than its box still scrolls sideways from its rows (a sideways drag scrolls the box,
  and only one that starts with the box at its end slides the row), but it should fit a
  phone's width: move what doesn't fit under the row's name, as the Budgets & Goals table
  does. A drag handle in a swiping row spreads `NO_SWIPE_PROPS`.
- The swipe runs to the list's edges: give the list's container no side padding and pad each
  row inside `SwipeReveal`, or the revealed buttons stop short and clip the row's focus rings.
- A row that opens something stretches its link over the whole row and ends in a
  `RowChevron` (`src/components/row-chevron/`). Importing `ChevronRight` elsewhere is
  ESLint-blocked (`no-restricted-imports`); a chevron that isn't a row's is allowed by file in
  `eslint-rules/conventions.ts`.
- A row's rounded container clips it (`overflow-hidden`), or the square row covers its
  corners. Anything drawn over a stretched link (a `Bar`) takes `pointer-events-none`, so a
  click on it still opens the row. Trying the swipe in the running app:
  [Testing touch gestures](../../docs/touch-gesture-testing.md).

## Create Buttons

- A create button sits in line with the heading of the section that manages what it creates,
  right-aligned beside it, never at the section's foot. For a section heading, put the buttons
  in `SectionHeader`'s `actions` (`src/components/section-header/`). A page's own create buttons
  sit right-aligned beside its `h1`, in `SectionHeader` or its own flex row. Labels name the
  action in words, in sentence case ("Add holding"). No lint rule can tell which section
  manages what, so this is a judgment call.
- Add buttons that sit together on one page share a size.

## Form Fields

- Mark an optional field with `FieldLabel`'s `optional` prop (`src/components/field-label/`),
  which follows the label with a muted "(optional)". A group of optional fields gets one heading
  instead: a `fieldset` whose `FieldLegend` has `optional`, with the fields' own labels
  unmarked. A required field has no marker. A hand-written "(optional)" is ESLint-blocked. An
  unset optional select shows its default ("None") as muted placeholder text.
- A form field's text is 16px on touch screens (`text-base`), shrinking only for a mouse or
  trackpad (`text-base pointer-fine:text-sm`): iOS Safari zooms in on focusing a smaller field,
  and a width breakpoint such as `md:` still catches a phone held sideways. A small size on a
  field's `className` is ESLint-blocked (`local/no-small-form-text`); the `ui/` primitives,
  which ESLint skips, are pinned by `src/components/ui/form-control-text-size.spec.tsx`. Never
  disable viewport zoom instead.
- Enter every amount through `CurrencyInput` (`src/components/currency-input/`); a
  `type="number"` input is ESLint-blocked. Give it `emptyIsZero` only when a blank amount is
  read as $0: it then shows a greyed-out 0.00 placeholder. A required amount, or one whose blank
  means "none" (no cash cap), stays blank, so the user can see it still needs a value.
- A date field that starts empty shows what to choose: `DateInput`
  (`src/components/date-input/`) with a `placeholder`, which `GoalFormField` uses for
  `type="date"`. The native field ignores `placeholder`, and Safari fills an empty one with
  today's date in grey.

## Storybook

- Story files are co-located with their component, in its folder:
  `ComponentName/ComponentName.stories.tsx`. `local/component-companions` requires one for
  every component in the folder layout.
- When adding or modifying a UI component, add or update its Storybook story to cover key
  visual states.
- Stories should use mock data fixtures — never import from Firebase or depend on runtime
  providers (QueryClient, Redux store, Next.js router). In story files ESLint blocks value
  imports of the `firebase` and `firebase-admin` SDKs, those providers, `@/services`, `@/hooks`
  and `@/store`; the schema types and enums in `@/lib/firebase` stay importable.
- Components that are too hook-dependent to render in isolation should use a presentational
  split: extract rendering into a `ComponentNameView` that accepts callbacks, and keep the
  original as a thin wrapper that wires up hooks.
- How the story suite, build and screenshot gallery run in CI:
  [`docs/storybook-ci.md`](../../docs/storybook-ci.md).

## Component Tests

The general test rules in [`src/AGENTS.md`](../AGENTS.md#tests) apply too.

- Test files are co-located with their component, in its folder:
  `ComponentName/ComponentName.spec.tsx`, or `ComponentName/ComponentName-tests/` once split.
  `local/component-companions` requires one or the other for every component in the folder
  layout.
- When adding or modifying a UI component, add or update its test to verify rendering behavior
  and key prop-driven states.
- Use `@testing-library/react` with `vitest`. Always call `afterEach(cleanup)`
  (`local/require-rtl-cleanup`).
- Do not use `.toBeInTheDocument()` (ESLint-enforced) — use `.toBeDefined()` or check
  `.textContent` instead.
- Import the component under test at the top of the file. A dynamic `import()` in any
  `.spec.tsx` file (or a `.tsx` file in a `*-tests/` folder) is ESLint-blocked: loading inside a
  test counts against that test's timeout, so it fails on a busy machine.
- Assert against copy constants (e.g., `HOME_PAGE_COPY`) rather than hardcoded strings. For
  swipe actions, `no-restricted-syntax` blocks a written-out label passed to `getSwipeAction`.
- Test presentational view components directly; avoid mocking hooks in tests where possible.
