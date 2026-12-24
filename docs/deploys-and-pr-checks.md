---
type: Reference
title: Deploys, previews and PR checks
description: Which code and config each deploy tier (production, staging, PR preview) runs, how to get a PR preview with the `preview` label, and what the pr-policy UAT gate and bot-automerge do on a PR.
resource: .github/workflows/preview-deploy.yml
tags: [deployment, vercel, previews, ci, pr-policy, uat]
---

# Deploys, previews and PR checks

## Preview deploys are opt-in

Vercel preview deploys are opt-in with the `preview` label. Test locally on a `<name>.localhost`
host by default (see Common Commands in the [root `AGENTS.md`](../AGENTS.md#common-commands)).
Add `preview` only to a PR that needs a real hosted domain, such as one that changes Google
sign-in. Routine previews of every functional PR used up Vercel's daily deploy quota.

- A labelled PR, drafts included, deploys once when the label is added and again on each push.
  Removing the label stops further deploys. The title type alone never deploys.
- The `Preview Deploy` workflow (`.github/workflows/preview-deploy.yml`) calls the shared
  [`rmartz/vercel-preview-ci`](https://github.com/rmartz/vercel-preview-ci) reusable workflow,
  which deploys via the Vercel CLI and posts the URL as a sticky PR comment.
- Each preview is also aliased to `pr-<N>.preview.budget.reedmartz.com`, the host to test on
  (Google sign-in only works on hosts under `budget.reedmartz.com`).
- Even with `preview`, a `[WIP]`-titled PR or one labelled `no preview` or `do not merge` gets no
  preview; after dropping `[WIP]`, push to deploy, since a title edit never redeploys.
- Automatic Git-integration previews are disabled by `git.deploymentEnabled` in `vercel.json`,
  which deploys `main` to production and no other branch.

## Three deploy tiers

- **Production** is `main`'s code with Production config (Vercel Git integration,
  `budget.reedmartz.com`).
- **Staging** is `main`'s code with Preview (staging Firebase) config: the `Staging Deploy`
  workflow (`.github/workflows/staging-deploy.yml`) calls `rmartz/vercel-preview-ci`'s
  `vercel-staging.yml` on every push to `main`, deploys a preview (never `--prod`) and aliases
  it to `staging.budget.reedmartz.com`.
- **Preview** is a PR's code with Preview config (above), served at its own
  `pr-<N>.preview.budget.reedmartz.com` host so it never competes with the staging host.

Staging and previews share the Vercel Preview environment and its config
(`deployment/staging.yml`). The one exception is values scoped in Vercel to the `staging`
placeholder branch, such as `NEXT_PUBLIC_APP_ENV=staging`, which the staging deploy pulls via
`env-branch: staging`. PR previews report `NEXT_PUBLIC_APP_ENV=preview`. This follows
vercel-preview-ci's
[golden pattern](https://github.com/rmartz/vercel-preview-ci/blob/main/docs/golden-pattern.md).

## pr-policy and the UAT gate

`pr-policy` judges each PR's own content and keeps the UAT gate. The `pr-policy` workflow
(`.github/workflows/pr-policy.yml`) runs `rmartz/pr-policy-action`, which posts the `pr-policy`
verdict (a check-run plus a matching commit status) and owns the `CI approval needed` label.

- As a Next.js app this repo keeps the UAT gate (no `skip-uat`): a code PR stays pending until
  it carries `no UAT needed` or a person's `UAT passed`.
- The workflow sets `stale-uat: disabled`, so pr-policy never removes a sign-off on a push;
  remove it yourself when a push changes what was tested.
- UAT covers only the app's user-facing behavior; CI and other tooling (workflows, actions,
  `scripts/`, lint/format/test config) is never user-facing, and a CI loosening needs
  `CI change approved` instead.
- Test-only, docs, CI and tooling, dependency-only, metadata-only, and `refactor`-titled PRs
  are exempt automatically.
- The workflow uses `pull_request_target` and never checks out PR code; the Action reads
  everything through the API.
- pr-policy's `title` check enforces the Conventional Commits PR title.

## bot-automerge

`bot-automerge` auto-merges green Dependabot patch/minor bumps. The `bot-automerge` workflow
(`.github/workflows/bot-automerge.yml`) calls the
[`rmartz/bot-automerge-action`](https://github.com/rmartz/bot-automerge-action) reusable
workflow, which arms GitHub-native auto-merge with a `rmartz-merge-bot` App token
(`MERGE_BOT_CLIENT_ID` / `MERGE_BOT_PRIVATE_KEY`, set as both Actions and Dependabot secrets).
Auto-merge lands once the required checks, `merge-safety` and the `pr-policy` UAT gate included,
pass. Every other PR is driven and merged by its author.
