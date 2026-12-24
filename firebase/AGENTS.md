# Firebase Security Rules

- Security rules live only in `firebase/database.rules.json`; never edit them in the Firebase
  console. The `Database Rules` workflow deploys them to staging on merge to `main`, and
  production needs a manual, approved run. See
  [`docs/database-rules-deployment.md`](../docs/database-rules-deployment.md).
- A rules change that goes with a breaking schema change is ordered around the merge as that
  page's [Deploying to production](../docs/database-rules-deployment.md#deploying-to-production)
  says; the schema directives are in [`src/lib/firebase/AGENTS.md`](../src/lib/firebase/AGENTS.md).
