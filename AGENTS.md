# Agent Directives

This file holds what applies everywhere in the repository. Each area's own directives are in an
`AGENTS.md` beside its code (the [directive map](#directive-map) lists them), and the reference
docs are under [`docs/`](docs/index.md).

## Documentation Loop

The docs are how one agent's research reaches the next. They only help if they are read, and an
answer that is written down only helps if the person with the question can find it.

1. **Read first.** Before starting a task, and before reading code, read
   [`docs/index.md`](docs/index.md) and the pages that match the task: how that part of the app
   works, its goals and its structure, and the directive file for each area you will touch (the
   [directive map](#directive-map)). Search the docs (`grep -ril <term> docs`, or the
   frontmatter `title`/`description`/`tags`) for the terms in the task. Go to the code to change
   it, not to rediscover what is already written down.
2. **Write down what you had to research.** When a task needed research whose answer the docs
   didn't have (how something works, why it is that way, a setup step, a gotcha), decide whether
   a future agent would need it, and if so write it down in the same PR: a page under `docs/`, a
   line in the nearest `AGENTS.md`, or a comment at the code. Not everything is worth keeping: a
   one-off detail the code states plainly isn't.
3. **Fix the path to answers that were hard to find.** When the answer did exist but you
   couldn't find it with what you knew at the start, improve the way to it: an index entry, a
   link from where the question arises, a better title or description, a pointer in the nearest
   `AGENTS.md`. If it lives somewhere no research before a task would reach (deep in an
   unrelated page, or only in code), add a page that points at it or move it to where it
   belongs.

[Writing docs agents can find](docs/writing-docs.md) says how; the
[review checklist](docs/review-checklist.md#documentation) checks it.

## Directive Map

Each `AGENTS.md` below is loaded when an agent reads or edits a file in its directory (Claude
Code, through the `CLAUDE.md` beside it), but read the one for an area before you start work
there: an agent that only searches or lists files there, or a tool that reads only the files
above its starting folder, never loads it. `scripts/agents-md-map.spec.ts` fails when an
`AGENTS.md` is missing from this list.

- [`src/AGENTS.md`](src/AGENTS.md): all application code: TypeScript, imports, data and date
  helpers, file size, exports, tests.
- [`src/components/AGENTS.md`](src/components/AGENTS.md): React components and everything a
  user sees: component folders, JSX, copy, tooltips, buttons, form fields, Storybook,
  component tests.
- [`src/app/AGENTS.md`](src/app/AGENTS.md): pages, layouts and API routes.
- [`src/lib/firebase/AGENTS.md`](src/lib/firebase/AGENTS.md): reading stored records,
  converters, and **any change to the shape of stored data** (launch status and migrations).
- [`firebase/AGENTS.md`](firebase/AGENTS.md): database security rules.
- [`deployment/AGENTS.md`](deployment/AGENTS.md): public environment config and `envctl`.
- [`.github/AGENTS.md`](.github/AGENTS.md): GitHub Actions pinning and the workflows.
- [`scripts/AGENTS.md`](scripts/AGENTS.md): repo scripts and checks, including migration,
  export-edit and seed scripts for stored data.
- [`eslint-rules/AGENTS.md`](eslint-rules/AGENTS.md): writing, testing and enabling a local lint
  rule.

A review (`/review`, or self-review's compliance pass) checks a diff against this file, the
`AGENTS.md` of every directory on each changed file's path (walk up from the file), and
[`docs/review-checklist.md`](docs/review-checklist.md), the judgment calls no rule enforces.
A reviewer reads the diff, not the files, so these load only when it opens them.

## Package Manager

- Always use `pnpm`. Never `npm` or `yarn`.

## Dependencies

- **Pin every `package.json` version specifier to a full `major.minor.patch`.** A range
  annotation (`^`, `~`) is allowed as a prefix, but the version after it must always be the
  complete three-part semver — `"^3.8.3"` or `"~3.8.3"`, never `"^3"` or `"^3.8"`, in every
  dependency block. Dependabot preserves the constraint style when it bumps a package, so a full
  pin records each bump in `package.json` itself; a short pin like `"^3"` hides minor/patch
  bumps in `pnpm-lock.yaml`, where they are easy to miss in review.
- The `package-pins` check enforces this across every `package.json`, plus the stricter exact
  pin (no range annotation) for Prettier and its plugins. It runs in CI via the
  `rmartz/repo-hygiene-action` action (`.github/workflows/repo-hygiene.yml`, configured in
  `.repo-hygiene.yml`).

## Common Commands

```bash
pnpm dev              # Start dev server
pnpm dev:uat <name> <port>  # Agents start a UAT dev server only this way (stop: pnpm dev:uat:stop <port>, which deletes .next unless --keep-cache follows)
pnpm build            # Production build
pnpm lint             # Lint
pnpm format           # Format
pnpm test             # Run tests with Vitest
pnpm tsc              # Type check
pnpm storybook        # Start Storybook dev server (port 6006)
pnpm build-storybook  # Build static Storybook
pnpm run env:validate # Validate deployment config files against schema
pnpm docs:validate    # Run the docs and Markdown link checks CI runs
pnpm agents:validate  # Run the AGENTS.md and CLAUDE.md checks CI runs
```

Local environment config (pulling `.env.local`, syncing values to Vercel) is
managed by the [`envctl`](https://github.com/rmartz/envctl) CLI, a personal global
tool rather than a project dependency. First-time local setup:

```bash
pnpm add -g @rmartz/envctl@latest   # install the CLI globally
pnpm add -g vercel@latest           # envctl delegates to the Vercel CLI on PATH
vercel login                        # authenticate the Vercel CLI
envctl config pull                  # write .env.local from Vercel's development target
```

The installs and login are once per machine. No `vercel link` is needed: the
repo commits its Vercel project link (`.vercel/project.json`), so every checkout
and worktree already resolves the budget project. `.env.local` is gitignored:
Claude Code worktrees copy it from the root checkout (via `.worktreeinclude`);
run `envctl config pull` in any other new worktree. Use `envctl config pull --env staging`
to pull the Preview values (as PR previews see them) instead, and `--force` to overwrite an existing
`.env.local`. There is no separate development Firebase project: the development
target points at the staging project (its public values come from
`deployment/staging.yml`), so local runs talk to the **staging** Firebase project
(`personal-budget-staging-a99af`). Pushing config to Vercel is in
[`deployment/AGENTS.md`](deployment/AGENTS.md).

To test the running app, open it at a `<name>.localhost` address of your own instead
of plain `localhost`: each one has its own passwordless staging test user. This needs the
values from `envctl config pull --env staging`
(see [Staging Test Accounts](docs/staging-test-accounts.md#local-test-users)).

`pnpm run env:validate` is the one env command in `package.json` (a local script
with no external dependency).

## Worktree Setup

After creating a git worktree (`git worktree add .git-worktrees/<name>`), run `pnpm install --frozen-lockfile` inside it before invoking any build, lint, format, type-check, or test commands. pnpm's `node-modules` linker creates per-directory `node_modules` trees; a fresh worktree has none. This step typically requires no network access when the global store is already populated, since only hardlinks are created — it takes a few seconds. To run the app locally the worktree needs the gitignored `.env.local`. Worktrees created by Claude Code copy it from the root checkout automatically (it is listed in `.worktreeinclude`). Otherwise, or if the root checkout has none, run `envctl config pull` (see [Common Commands](#common-commands)).

## Preventing Recurrence

Every piece of review feedback is two tasks: fix this instance, and stop the next one. The feedback may come from a person, the `/review` skill, a bot, or a CI failure. After the fix, climb this ladder and take the **highest rung that fits**. Settle on a lower rung only when every rung above it doesn't fit.

1. **Make it unrepresentable.** Change a type or API so the mistake doesn't compile. Examples: a union instead of a loose `string`, a required field, or one named module that owns the operation.
2. **Enable an existing lint rule.** Core ESLint, typescript-eslint or an installed plugin may already catch it. A `no-restricted-syntax` selector or a `no-restricted-imports` entry in `eslint-rules/restrictions.ts` covers most "never do X (here)" feedback in a few lines.
3. **Write a custom ESLint rule** in `eslint-rules/` (see [its AGENTS.md](eslint-rules/AGENTS.md)). **Strongly favored** whenever the pattern shows in the syntax tree or the types but no existing rule fits. A rule is usually well under 100 lines plus a `RuleTester` spec. It runs in the editor, in pre-commit and in CI, and when the fix is mechanical it fixes the code too. Don't settle for prose because a rule looks like effort.
4. **Add another automated check**, for what ESLint can't see (file layout, config files, cross-file invariants): a test that pins the behavior, a `scripts/` check, or a `repo-hygiene` check.
5. **Write it down.** Add or sharpen a directive in the `AGENTS.md` of the area it governs, or an item in [`docs/review-checklist.md`](docs/review-checklist.md), only for what needs judgment, such as naming quality, when to split a component, or test design. Prose is the last resort, because it only works when someone notices, every time.

A one-off slip that no reasonable rule would catch needs only the fix. Say so; don't force a rule.

When you add a rule or check:

- **Give the rule its own PR** unless it is small and its fixes touch only files the reviewed PR already changes; don't let a review grow a feature PR. If it can't be done now, open a `Tech Debt` issue with the rule ready to enable. Don't fall back to prose.
- **Fix every existing violation in the PR that enables the rule**, using the rule's auto-fix where it has one, so `pnpm lint` stays at zero warnings. If the violations are too many or too risky to fix in scope, open a `Tech Debt` issue with the rule ready to enable.
- **Scope exceptions in config** (`files` / `ignores` in `eslint-rules/conventions.ts`), not with blanket disables. Give a single justified exception `// eslint-disable-next-line <rule> -- <reason>`.
- **Point the prose at the rule** that now enforces it, and trim what the rule fully covers: the rule is the source of truth. Keep the parts it can't check.
- **Report the rung in your reply to the feedback**: the rule or check that now prevents it, or why none fits.

## Agent Directive Files

- **Directives live in `AGENTS.md`, never in `CLAUDE.md`.** A directory's `AGENTS.md` is the
  single source of truth for its agent instructions. Two kinds live in `docs/` instead, linked
  from here: judgment calls that reviews check, in
  [`docs/review-checklist.md`](docs/review-checklist.md), which binds like any directive, and
  rules for writing docs, in [`docs/writing-docs.md`](docs/writing-docs.md).
- **Every `AGENTS.md` has a companion `CLAUDE.md`** in the same directory, and every `CLAUDE.md`
  has a companion `AGENTS.md`. The two files are always paired.
- **Every `CLAUDE.md` is a bare wrapper** whose only content is the Claude Code import line
  `@AGENTS.md` — no directives, no other text, no symlinks. This feeds the `AGENTS.md` directives
  to Claude Code while keeping them authored once, so the two files can never drift.
- This pairing is enforced in CI by the `md-pairing` check in the `rmartz/repo-hygiene-action`
  action (`.github/workflows/repo-hygiene.yml`, configured in `.repo-hygiene.yml`).
- **A directive goes in the narrowest `AGENTS.md` it fits:** that of the deepest directory
  that contains every file it governs, so an agent loads only the rules for the area it
  touches. A directive that spans sibling areas is the exception: it goes in each area's file
  rather than their shared parent, in full in one with a one-line link from the other, so it is
  still written once. It goes in the shared parent only if it is genuinely general there, true
  of the parent's other areas too. This file holds only what applies everywhere. A new
  `AGENTS.md` gets its `CLAUDE.md` and a line in the [directive map](#directive-map). Never put one under `docs/`, where the OKF checks read every
  `.md` as a page: directives about docs go in [`docs/writing-docs.md`](docs/writing-docs.md).
- `AGENTS.md` files are hand-authored: `next.config.ts` stops `next dev` from writing its block
  into them, and `scripts/check-next-agent-blocks.mjs` (pre-commit and the Lint CI job) fails on
  one.

## Git and Pull Requests

- Branch names: lowercase with hyphens, prefixed by type: `feature/`, `chore/`, `refactor/`, `docs/`, with issue number suffix (e.g., `feature/user-profile-42`).
- Commit messages: imperative verbs (Add, Implement, Fix, Update, Extract, Remove). No `feat:`/`fix:` prefixes.
- PR titles must follow Conventional Commits format: `<type>: description` or `<type>(<scope>): description`. Valid types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `style`, `perf`, `ci`, `build`, `revert`. A `!` suffix is allowed before the colon to denote breaking changes (e.g., `feat!: remove legacy auth`). This is enforced by pr-policy's `title` check, part of the `pr-policy` check.
- PR descriptions must use `Closes #123`, `Fixes #123`, or `Resolves #123` to trigger GitHub's automatic issue close on merge. Phrases like "Addresses #123" or "Related to #123" do NOT trigger auto-close.
- PR descriptions are descriptive prose, not a task checklist ([what a good one covers](docs/review-checklist.md#pull-request)).
- **Vercel preview deploys are opt-in with the `preview` label.** Test locally on a `<name>.localhost` host by default; add `preview` only to a PR that needs a real hosted domain, such as one that changes Google sign-in. Previews, the three deploy tiers, the `pr-policy` UAT gate and `bot-automerge`: [Deploys, previews and PR checks](docs/deploys-and-pr-checks.md).
- **A code PR waits on the UAT gate** until it carries `no UAT needed` or a person's `UAT passed`; pr-policy never removes a sign-off on a push, so remove it yourself when a push changes what was tested.
- When picking the next task from a milestone, use `gh issue list --milestone "<milestone title>" --state open`.
