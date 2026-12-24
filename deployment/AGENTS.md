# Deployment Config

Public (non-secret) environment config lives in `deployment/{env}.yml` and is validated against
`deployment/schema.yml`. Only `NEXT_PUBLIC_*` and explicitly allowlisted keys are permitted;
patterns matching `*SECRET*`, `*_TOKEN*`, or `*PRIVATE_KEY*` are hard-denied.

- To validate config files against schema locally: `pnpm run env:validate` (also runs in the
  pre-commit hook and the CI `Validate Config` workflow).
- Sync config values to Vercel with `envctl config push` (preview with `--dry-run` first; it
  upserts and never deletes). Each `deployment/{env}.yml` maps to a Vercel target
  (`production` → Production, `staging` → Preview), and the Development target is populated
  implicitly from `staging.yml`. Only the default (`--env all`) or `--env development` updates
  Development — `--env staging` alone leaves it stale, so after editing `staging.yml` run plain
  `envctl config push`. `envctl` is local-only — not wired into CI. Pulling a local `.env.local`
  is under Common Commands in the [root `AGENTS.md`](../AGENTS.md#common-commands).
- Secret scanning (gitleaks) was provided by the shared deploy-scripts package and has been
  removed with it — there is currently **no** gitleaks scan locally or in CI. envctl does not
  provide secret scanning, so restoring it is still pending. Until then, take extra care not to
  commit secrets (`.gitleaks.toml` is retained for when scanning returns).
- Which Vercel environment each deploy tier uses:
  [`docs/deploys-and-pr-checks.md`](../docs/deploys-and-pr-checks.md).
