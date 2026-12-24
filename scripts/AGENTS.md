# Repo Scripts and Checks

Node scripts that run in CI, in hooks or by hand (`check-*`, `validate-config`, `seed-staging`,
`dependabot-audit`, `mint-test-token`), with their specs beside them.

- Code here is outside `src/`: it has no `@/` alias and keeps relative imports.
- A check for something ESLint can't see (file layout, config files, cross-file invariants) is
  rung 4 of [Preventing Recurrence](../AGENTS.md#preventing-recurrence) and lives here, with a
  spec. Wire it into the Lint CI job (`.github/workflows/ci-actions.yml`) or the pre-commit hook
  (`.husky/pre-commit`) as `scripts/check-next-agent-blocks.mjs` is.
- Specs follow the test rules in [`src/AGENTS.md`](../src/AGENTS.md#tests) (`.spec.ts`,
  `describe`/`it`, `make{Domain}()` fixtures, generic or parody names) and its
  [test design](../docs/review-checklist.md#test-design).

## Scripts That Touch Stored Data

The rules for these are in
[`src/lib/firebase/AGENTS.md`](../src/lib/firebase/AGENTS.md#schema-migrations); read them
before writing one. In short:

- A migration script in `scripts/migrations/` reads the old data shape and writes the new one.
  It is idempotent (safe to run multiple times) and never deletes old data until the migration
  is verified complete.
- An export-edit script in `scripts/export-edits/` turns an old export file into a new one, has
  a spec, and never touches the database.
- `seed-staging.mjs` and the `/test-user` sample data (`src/server/test-user/staging-profiles.ts`)
  move to a new data shape in the same PR as the change.
