---
type: Guide
title: Review checklist
description: The judgment calls no lint rule or check enforces, which /review and the self-review compliance pass check a diff against — code style, enums, oversized files, improve-on-write, test design, PR descriptions and the documentation loop. Read it before writing code, too.
tags: [review, conventions, code-style, tests, documentation]
---

# Review checklist

Most conventions here are enforced by ESLint or a CI check, and the `AGENTS.md` beside the code
names the rule. This page holds the rest: calls that need judgment, which a reviewer makes by
reading the diff. `/review` and the self-review compliance pass check every diff against it, and
an author who reads it first saves a round. A finding from this list follows the
[recurrence ladder](../AGENTS.md#preventing-recurrence): if a rule could catch it, propose the
rule.

## Code

- **Favor type inference.** Explicit generic type arguments (for example, `someFn<Foo>(...)`)
  are a code smell when TypeScript can infer them.
- **No unnecessary helpers.** Do not extract logic into a helper function unless it separates
  significant logic or belongs in a different module. Three similar lines is better than a
  premature abstraction.
- **Interface names are scoped to their component** (`interface UserProfileCardProps`, not a
  generic name). `local/component-props-interface` blocks inline types and a bare `Props`; the
  scoping is by convention.

## Enums and unions

For a fixed set of named values use a string union (`type Tier = "investment" | "reserve"`), or
an `as const` array when you also need the values at runtime for validation/iteration
(`const TIERS = ["investment", "reserve"] as const; type Tier = (typeof TIERS)[number]`). Both
stay **structural**, so serialized/wire strings — Firebase documents, query params, API payloads
— assign without a cast and emit ~no runtime. A string `enum` is **nominal**: it rejects the
underlying literal and forces a cast at every serialization boundary, and a plain `enum` ships a
runtime object (`const enum` is unavailable under `isolatedModules`).

The deciding question is the serialization boundary: a value that crosses a wire/persistence
boundary with no converter seam → structural union / `as const`; an **internal-only** set you
iterate as a unit and never serialize raw → an `enum` is fine. An enum already isolated behind a
converter seam (`{domain}ToFirebase()` / `firebaseTo{Domain}()`) also stays — the seam
centralizes the boundary; the `src/lib/firebase/schema/` enums sit here deliberately and should
not be churned. Export any enum you keep from the module barrel.

## Oversized files

When a PR substantially modifies a file and that change pushes it past the recommended split
threshold (more than 20% over the line limit — ~240 lines for source, ~360 for tests), splitting
that file by logical concern is **in scope for the same PR**, not a separate change to defer.
A reviewer who sees such a file left unsplit decides, based on how substantial the modification
was, whether to require the split within that PR or defer it to a follow-on `Tech Debt` ticket:
require it when the file was substantially reworked; defer it when the change was incidental or
small relative to the file's size. Either way the unsplit file doesn't pass silently: it is
flagged for a decision.

## Improve on write

Leave code cleaner than you found it (the Boy Scout Rule). When you make a substantial change
inside a domain/feature, take the opportunity to improve its structure, not just land the
change. `src/` is currently **type-siloed**: `hooks/`, `services/`, and `lib/` are split away
from the `components/<domain>/` they belong to. When you substantially touch a domain,
opportunistically move its scattered hook/service/domain-logic files toward that domain's
**vertical** and colocate them (spec/stories/copy alongside the component), per the target
structure in issue #383. This is the same in-scope, along-a-clean-seam improvement as the split
rule above — **not** license for a sprawling reorg of untouched code, and **not**
terseness/code-golf; keep the migration scoped to what you touched. Issue #383 is the north star
for the target vertical structure; `eslint-plugin-boundaries` will enforce the domain boundaries
once configured (tracked in #383). See "Vertical structuring (colocation)" in
`~/.claude/knowledge/guidance/code-style.md`, in the agent knowledge base.

## Test design

- **Control inputs and outputs.** Do not rely on a function's default return values as the
  assertion of a test unless the purpose of the test is specifically to verify those defaults.
  Use explicit, non-default values so a passing test proves the value was produced by logic, not
  inherited from an initializer.
- **One reason to fail per test.** Each test should assert a single logical outcome. Helper
  functions are fine, but if a test invokes two functions from the codebase it should be
  explicitly testing how those two interact. Incidental coverage of a second function is not a
  reason to combine assertions.
- **Keep tests simple.** A failing test should make it immediately obvious whether the failure
  is a bug or an intentional change in behavior. If understanding a failure requires reading
  more than one layer of test setup or multiple assertions, split the test.
- **Granularity scales with level of abstraction.** Low-level functions (pure utilities,
  serializers) warrant thorough edge-case coverage. High-level functions (service
  orchestration) should have smoke tests that verify they correctly apply the lower-level logic
  — not re-test every edge case that belongs in the lower-level tests.

## UI

- UI changes follow the [UX and copy guidelines](ux/guidelines.md), and create buttons sit
  beside the heading of the section that manages what they create
  ([`src/components/AGENTS.md`](../src/components/AGENTS.md#create-buttons)); no rule can tell
  which section that is.

## Pull request

- The description is descriptive prose, not a task checklist: what the PR does and why, key
  technical decisions or non-obvious choices, and manual testing steps for user-facing changes.
  Task checklists, placeholder text and generated implementation logs are not substitutes.

## Documentation

- A change that makes a page under `docs/` or an `AGENTS.md` wrong updates it in the same PR.
- A new subsystem, data shape, workflow or non-obvious decision is written down where the next
  agent will look first, and linked from the nearest `AGENTS.md` or index
  ([Writing docs agents can find](writing-docs.md)).
- Does the diff work around something the docs should have said (a setup step, a gotcha, a
  hidden constraint)? Then the docs are missing it: the
  [documentation loop](../AGENTS.md#documentation-loop) asks the author to add it, or to fix the
  path to it if it already exists somewhere hard to find.
- A new or moved directive sits in the narrowest `AGENTS.md` it fits, the deepest directory
  whose whole subtree it applies to
  ([Agent Directive Files](../AGENTS.md#agent-directive-files)), and isn't repeated in a
  broader file. A components-only rule in `src/AGENTS.md`, or an area's rule in the root, is in
  the wrong place.
