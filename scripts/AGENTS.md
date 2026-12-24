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

Migration scripts (`scripts/migrations/`), export-edit scripts (`scripts/export-edits/`) and
`seed-staging.mjs` follow [Schema Migrations](../src/lib/firebase/AGENTS.md#schema-migrations)
in `src/lib/firebase/AGENTS.md`: read it before writing or changing one.
