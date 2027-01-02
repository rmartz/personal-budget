# Application Code

Directives for all code under `src/`. UI code also follows
[`src/components/AGENTS.md`](components/AGENTS.md); code that reads or writes stored data also
follows [`src/lib/firebase/AGENTS.md`](lib/firebase/AGENTS.md). **A change to the shape of
stored data (in `src/server/data/`, a service or an API route as much as in `src/lib/firebase/`)
is a schema change: read its [Schema Migrations](lib/firebase/AGENTS.md#schema-migrations)
before making it.** The judgment calls that no rule enforces, which reviews check, are in
[`docs/review-checklist.md`](../docs/review-checklist.md):
read it before writing code, not after review flags it. Before changing Reconcile or its figures,
read [what it is for](../docs/reconcile.md).

## TypeScript

- Strict mode throughout; `any` and `@ts-ignore` are blocked by ESLint (`strictTypeChecked`).
- Do not use `null` unless required for API compatibility or when explicitly distinguishing
  `null` from `undefined`. Prefer `undefined` for absent/optional values throughout the
  codebase.
- `String()` on a value that may be `null`/`undefined` is blocked
  (`local/no-nullish-string-conversion`): it would produce the text "null" or "undefined".
  Handle the missing case first.
- Use `async/await`; `.then()` chains are blocked by ESLint (`no-restricted-syntax`).
- **Default fixed value-sets to a structural type, not an `enum`:** a string union, or an
  `as const` array when you also need the values at runtime. A string `enum` is nominal and
  forces a cast at every serialization boundary. An internal-only set you iterate as a unit and
  never serialize raw, or an enum already behind a `{domain}ToFirebase()` /
  `firebaseTo{Domain}()` converter
  (the `src/lib/firebase/schema/` enums), may stay an `enum`; export any enum you keep from the
  module barrel. The reasoning is in
  [the review checklist](../docs/review-checklist.md#enums-and-unions).

## Modules and Exports

- **Size**: keep source files under ~200 lines (split at ~240) and test files under ~300 lines
  (split at ~360), split by logical concern. ESLint's `max-lines` sets hard caps at 2× those
  (400 for source, 600 for `*.spec`/`*.test`/`*-tests/` files), run by the `Lint` CI job and
  `lint-staged`: a backstop, not the target. A PR that substantially modifies a file and pushes
  it past the split threshold splits it in the same PR
  ([how reviews decide](../docs/review-checklist.md#oversized-files)).
- When splitting a test file, organize it into a `{module}-tests/` directory with
  domain-specific files.
- **Type files**: convert large type files into barrel-exported directories with one file per
  logical domain.
- Add a barrel `index.ts` when a component or module directory exposes a public API or already
  follows a barrel pattern (every component folder has one); do not require one for every
  directory (ShadCN-generated `src/components/ui/` has no barrel by convention).
- Use named exports, not default exports, except for Next.js special route files such as pages
  and layouts, Redux slices, and Storybook story files, where the only allowed default export
  is the required `export default meta`; stories and components themselves stay named exports
  (`no-restricted-exports`, exceptions scoped in `eslint-rules/conventions.ts`).
- **Improve on write**: leave a domain cleaner than you found it. `src/` is type-siloed today
  (`hooks/`, `services/` and `lib/` apart from the `components/<domain>/` they serve); when you
  substantially touch a domain, move its scattered files toward that domain's vertical, scoped
  to what you touched ([details](../docs/review-checklist.md#improve-on-write), target in
  issue #383).

## Code Conventions

- **Inside `src/`, import through the `@/` alias, never a relative path**
  (`local/no-relative-imports`, auto-fixes). Stylesheets such as `./globals.css` are the
  exception, as is a path that leaves `src/`. Code outside `src/` (`eslint-rules/`, `scripts/`)
  has no alias and keeps relative imports.
- **Client code never calls `fetch` directly; it calls the app's `/api` through `fetchApi`
  (`@/services/api-fetch`)** (`no-restricted-globals` / `no-restricted-properties`, scoped in
  `eslint-rules/conventions.ts`): `fetchApi` counts the records the server couldn't read, which
  the app then tells the user about. Any other client fetch needs a scoped exception in that
  config.
- **Write a value that saves as it is typed through `saveInOrder` (`@/lib/save-order`)**, inside
  its service where it can be, as `patchReconciliation` does: a save from a page the user has left
  can otherwise finish last and replace a newer value.
- **Read stored records only through the helpers that report a bad one**
  (`local/no-unreported-read`); see [`src/lib/firebase/AGENTS.md`](lib/firebase/AGENTS.md#reading-stored-records).
- **Format and parse dates only through `@/lib/dates`** (`local/no-ad-hoc-date-format`):
  `CalendarDay` for `YYYY-MM-DD` days (still defined in `@/lib/calendar-day` until #804 moves
  it), plus the named formatters, `YYYY-MM` months and ISO timestamps. When you need a new
  format, add a named function there that says whether it reads the local or the UTC calendar.
  The rule follows date parts into a string or rendered JSX text, directly or through one
  variable assigned once, not through a helper or an array `.join()`, so don't route around it
  that way. Tests, stories and fixtures are exempt.
- **Format amounts only through `@/lib/formatters`** (`no-restricted-syntax`): `formatCurrency`,
  `formatSignedCurrency` for a change, `formatAmountDigits` for the digits beside a separate `$`
  (never a negative amount, whose sign goes before the `$`), or `formatWholeCurrency` for an
  approximate amount, which takes `"cost"` (rounds up) or `"funds"` (rounds down). Each writes a
  negative amount with a true minus sign, which `Intl` does not. Add any new number format there.
  How figures look on screen is in [the UX guidelines](../docs/ux/guidelines.md#figures-and-states).
- **No spurious variables** (`local/no-immediate-return`, auto-fixes where safe): return the
  expression directly.
- **No IIFEs** (ESLint-enforced): extract a named helper, or compute the value with a plain
  expression.
- **No function-style type imports** (ESLint-enforced): use `import type { … } from "…"`, never
  inline `import("…").Type`. Dynamic `await import("…")` remains acceptable for services that
  require conditional loading (e.g., Sentry instrumentation), except in `.spec.tsx` files.
- **Alphabetical ordering** wherever sequence has no semantic value, to minimize merge
  conflicts: imports and barrel re-exports (`simple-import-sort`, `pnpm lint --fix`), and enum
  members and `as const` objects
  (`local/alphabetical-members`, an editor suggestion). Exempt: enums with any implicit, numeric
  or computed member, and objects with a spread or a computed key. Where order is meaningful at
  runtime (`Object.values` building a dropdown), disable the rule on that line with a reason.
- **Redux slices**: file suffix `-slice.ts`.

## Privacy Policy

- **A change to what happens to users' data updates the privacy policy**
  ([`PrivacyPolicy.copy.ts`](components/legal/PrivacyPolicy/PrivacyPolicy.copy.ts)) and its
  "Last updated" date in the same PR. That covers storing a new kind of data, sending data to
  another service, backups, and any change to cookies, browser storage, Sentry reports, MCP
  access, export or account deletion. The policy states only what is true today. The terms
  ([`TermsOfService.copy.ts`](components/legal/TermsOfService/TermsOfService.copy.ts)) repeat
  some of its claims, such as backups: update those too, with the terms' own date.

## Tests

- Use `.spec.ts` / `.spec.tsx`, not `.test.ts` (ESLint-enforced).
- Use `describe`/`it` from Vitest, not `test` (ESLint-enforced).
- Test fixture generators use `make{DomainName}()` (e.g., `makeUser()`, `makeSession()`).
- Sample and test data uses generic or parody names, never real company names.
- Test design (control inputs and outputs, one reason to fail, keep tests simple, granularity
  by level) is in [the review checklist](../docs/review-checklist.md#test-design).
- Component tests have more rules: [`src/components/AGENTS.md`](components/AGENTS.md#component-tests).
