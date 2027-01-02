# GitHub Actions and Repo Automation

## Pinning Actions

- **Pin every external GitHub Action to a full commit SHA _and_ a full `major.minor.patch`
  version comment**: `uses: actions/checkout@<40-hex-sha> # v7.0.0`. A mutable tag (`@v7`) can be
  re-pointed at malicious code by a compromised maintainer or token; an immutable SHA cannot.
  The `# vMAJOR.MINOR.PATCH` comment is required, not cosmetic — Dependabot reads it to know the
  current version, and tracks partial comments (`# v7`, `# v7.0`) inconsistently, so a SHA with
  no or partial version comment is pinned but un-updatable. Local composite actions
  (`./.github/actions/*`) and `docker://` image refs are exempt — they are not mutable Git tags.
- The `action-pins` check enforces **both** the SHA pin and a full-semver version comment across
  every workflow and composite action. It runs in CI via the `rmartz/repo-hygiene-action` action
  (`.github/workflows/repo-hygiene.yml`). Dependabot's `github-actions` updater then bumps the SHA
  and the `# vX.Y.Z` comment together on new releases.

## What the Workflows Do

How previews, staging, `pr-policy` and `bot-automerge` work is in
[`docs/deploys-and-pr-checks.md`](../docs/deploys-and-pr-checks.md). The database rules
workflow is in [`docs/database-rules-deployment.md`](../docs/database-rules-deployment.md), and
Storybook's in [`docs/storybook-ci.md`](../docs/storybook-ci.md).

A workflow that copies or exports users' data, such as a scheduled backup, also updates the
[privacy policy](../src/AGENTS.md#privacy-policy).
