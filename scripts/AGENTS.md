# Repo Scripts and Checks

Node scripts that run in CI, in hooks or by hand (`check-*`, `validate-config`, `seed-staging`,
`dependabot-audit`, `mint-test-token`, `dev-uat`), with their specs beside them.

- Code here is outside `src/`: it has no `@/` alias and keeps relative imports.
- The `dev-uat*` scripts delete build caches in other worktrees, and allow rules match their
  commands. Before changing one, read [what may be deleted](../docs/uat-dev-server.md#clearing-build-caches),
  and never run `pnpm dev:uat` to try a change: it clears caches in the real worktrees. Use a
  worktree of a separate clone. Run their specs on a Mac before pushing: the ones that need `lsof`
  or a file system that ignores letter case can be skipped in CI, which runs Linux.
- A check for something ESLint can't see (file layout, config files, cross-file invariants) is
  rung 4 of [Preventing Recurrence](../AGENTS.md#preventing-recurrence) and lives here, with a
  spec. Wire it into the Lint CI job (`.github/workflows/ci-actions.yml`) or the pre-commit hook
  (`.husky/pre-commit`) as `scripts/check-next-agent-blocks.mjs` is.
- A spec here can also check a cross-file invariant directly, with no script: it runs in the
  `node` Vitest project in CI. `agents-md-map.spec.ts` (the root directive map) and
  `docs-reachability.spec.ts` (Markdown outside `docs/`, and the `docs-links` roots) are two;
  `pnpm agents:validate` and `pnpm docs:validate` run them with repo-hygiene's checks, as
  [Writing docs agents can find](../docs/writing-docs.md#format) describes.
- Specs follow the test rules in [`src/AGENTS.md`](../src/AGENTS.md#tests) (`.spec.ts`,
  `describe`/`it`, `make{Domain}()` fixtures, generic or parody names) and its
  [test design](../docs/review-checklist.md#test-design).

## Scripts That Touch Stored Data

Migration scripts (`scripts/migrations/`), export-edit scripts (`scripts/export-edits/`) and
`seed-staging.mjs` follow [Schema Migrations](../src/lib/firebase/AGENTS.md#schema-migrations)
in `src/lib/firebase/AGENTS.md`: read it before writing or changing one.

A script that keeps a copy of users' data, or changes what deleting an account removes, also
updates the [privacy policy](../src/AGENTS.md#privacy-policy).
