This directory follows the [Open Knowledge Format (OKF)](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md): each page is a markdown file with a YAML frontmatter block, and pages cross-link with normal markdown links. The frontmatter lets agents retrieve the right reference material before a task without parsing prose.

Each page's `type` is drawn from this repo's vocabulary:

- **Schema** — structured descriptions of a data shape or storage layout (fields, paths, types).
- **Reference** — factual reference material for a subsystem (architecture, deployment config, domain glossary).
- **Guide** — procedural how-to documentation (setup steps, runbooks).
- **Design** — forward-looking design proposals and architecture plans for features not yet built (or mid-build).

This is a `type` convention, not a closed set — add a new value when none fits, and record it here.

# Start here

Read this list before a task (the Documentation Loop in [`AGENTS.md`](../AGENTS.md#documentation-loop)), then the pages that match it.

- [Agent directives](../AGENTS.md) - What applies everywhere, and the directive map: which `AGENTS.md` governs each area of the code.
- [Technical architecture](../ARCHITECTURE.md) - The stack, the project's folder structure, the Firebase, service, state and auth patterns, and the CI/CD setup.
- [Review checklist](review-checklist.md) - The judgment calls that reviews check and no rule enforces.
- [Contributing](../CONTRIBUTING.md) - Prerequisites and setup, branch naming, commits and the pull request workflow.

# Sections

- [UX](ux/index.md) - The app's UX and copy guidelines, the use cases for a UX audit, and the plan for a persona-based audit.

# Schema

- [Firebase Realtime Database Schema](database-schema.md) - Path structure, field formats, and security rules for all user data in the Firebase Realtime Database, and the owner's steps for the Bills cutover (backing up, re-entering Bills, and the optional cleanup of the old records).

# Reference

- [Authentication and Sessions](authentication.md) - How sign-in is held across the Firebase client and the server's session cookie, how a lost client sign-in is restored, the same-site Google sign-in handler with the OAuth settings it needs, what happens when Google sign-in uses the address of an existing password account, and how an account and all its data are deleted.
- [Cadences and smoothed funding](schedule.md) - How a Bill's or Budget's cadence becomes due days (month-end clamping, twice a month), and how `src/lib/schedule` smooths its monthly funding: the steady amount, catch-up spread, horizon, cap and prorated set-aside; and how the ledger replay funds Bills and Budgets with a cadence (funding order, Bill caps) and `writeDueBills` writes Bill payments ahead, on every read of Ledger data since there is no daily job; what a Budget that repeats weekly, every 2 weeks or twice a month collects, has left in its current period and carries over; what lowering or raising an amount, or closing a record, does to its money and who shares it; what a Bill's month costs once some of its payments are made; and what editing a Bill (same or new schedule), deleting it, or editing one payment does to the payments written ahead; which due day the Edit dialog shows; what the Ledger page's "Estimated set-aside" lines total; why a Bill's average monthly cost can differ from what it is collecting; and how a payment the Ledger couldn't cover is owed and repaid.
- [What Reconcile is for, and what it counts as unallocated](reconcile.md) - The goal every change to Reconcile must keep (enter balances and upcoming Bills once a month, follow the recommendations and walk away), what "unallocated cash" means, why a Ledger deposit dated after the balances stays scheduled until they are entered again, and what happens when the Holdings are worth less than the Ledgers have invested.
- [Dependabot grouping audit](dependabot-audit.md) - How `scripts/dependabot-audit.mjs` classifies every Dependabot PR's outcome and reports per-group intervention rates, keeping the `dependabot.yml` grouping evidence-based.
- [Storybook CI (shared rmartz/storybook-ci)](storybook-ci.md) - How the Storybook story suite, build (with its canary render check), and screenshot gallery delegate to the shared rmartz/storybook-ci reusable workflows, and the `STORYBOOK_SCREENSHOT_PAT` setup.
- [Deploys, previews and PR checks](deploys-and-pr-checks.md) - Which code and config each deploy tier runs, how to get a PR preview with the `preview` label, and what the `pr-policy` UAT gate and `bot-automerge` do.
- [Open Knowledge Format (OKF)](open-knowledge-format.md) - How this repo structures `docs/` as OKF (frontmatter, the `type` vocabulary, reserved files, index reachability), with Google's spec as the authoritative reference.

# Guide

- [Deploying the Database Rules](database-rules-deployment.md) - How `firebase/database.rules.json` reaches the staging and production Realtime Databases, how drift is detected, and the one-time credential setup.
- [Review checklist](review-checklist.md) - The judgment calls no lint rule enforces, which `/review` and the self-review compliance pass check a diff against: code style, enums, oversized files, test design, PR descriptions and docs.
- [Staging Test Accounts](staging-test-accounts.md) - Sign in locally as an isolated test user with no password at `<name>.localhost`, and the seeded email/password test users in the staging Firebase project.
- [Testing the MCP server](mcp-server-testing.md) - Mint a staging ID token and exercise the MCP tools (locally or against a preview) from a Claude Code session or the CLI.
- [Testing touch gestures](touch-gesture-testing.md) - Try a swipe-to-reveal row (`SwipeReveal`, `SwipeRevealRow`) and other touch-only behaviour in the running app: the built-in browser's mobile preset, a Playwright script, or the iOS Simulator drag that opens a row.
- [Running a UAT dev server, and clearing its build cache](uat-dev-server.md) - Start and stop a dev server for someone to test on (`pnpm dev:uat`), and why a worktree's `.next` build cache was deleted or kept when the disk fills up.
- [Writing docs agents can find](writing-docs.md) - How to add or change a page under `docs/`: the OKF frontmatter and index rules, and how to title, link and place an answer so the person with the question finds it.

# Design

- [Versioned data roots](data-versioning.md) - How stored data changes shape after launch: each user's data in a folder named for its version, upgraded all at once by the server with the old folder kept as a backup, and older tabs kept from writing.
- [Savings Goal Liquidity Planning](savings-goal-liquidity-planning.md) - Purchase-date-aware savings goals that glide funds between investments and cash to hit expected purchase dates without forced sales, via a planning layer that emits a thin liquidity target the reconcile engine executes.
