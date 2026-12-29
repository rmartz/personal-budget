# Stored Data (Firebase)

Directives for reading, writing and changing the shape of data stored in the Firebase Realtime
Database. The stored shape itself is documented in
[`docs/database-schema.md`](../../../docs/database-schema.md); where it is heading is
[`docs/data-versioning.md`](../../../docs/data-versioning.md). Security rules have their own
directives in [`firebase/AGENTS.md`](../../../firebase/AGENTS.md).

## Converters

- Firebase schema conversions are named `{domain}ToFirebase()` / `firebaseTo{Domain}()`. A
  `{domain}ToFirebase()` leaves an unset field out instead of setting it to `undefined`, which
  the database refuses (`local/no-undefined-firebase-field`).

## Reading Stored Records

- **Read stored records only through the helpers that report a bad one**
  (`local/no-unreported-read`): a collection with `parseCollection` (or `readCollection`, when
  the result must not be acted on if a record was skipped, or `storedCollection`,
  `@/lib/firebase/schema/parse-collection`), a single record with its `firebaseTo*()` converter
  in `readOrReport` (`@/lib/firebase/read-or-report`). Read the account list with
  `parseAccounts` (`@/lib/accounts/account-order`), which also sorts it by type, then oldest
  first, so every list of accounts agrees (`no-restricted-imports` blocks its converter
  elsewhere). Never cast a stored value or catch a converter's error yourself: the record would
  crash the page or vanish. The rule can't follow a stored value through a variable, so check
  an entry from `storedCollection` with a schema, not a cast (a write that only looks for a link
  to another record may `safeParse` just that field).

## Schema Migrations

**Launch status: launched (owner-only data).** This line is the one marker of which rules below
apply. Launch is when real user data starts being stored in production; the repository owner's
own finances have been stored there since December 2026. `(owner-only data)` means production
holds only the owner's own data, which allows the owner-only exception below; it is dropped
before anyone else's data is stored. Change this line only when the repository owner says so,
and never infer its state yourself.

- A **breaking change** is any modification to the Firebase Realtime DB path structure or field
  format that would cause existing stored data to be misread, ignored, or crash the application
  — for example: renaming a path segment, changing a field's type, removing a required field,
  or altering an enum's serialized value.
- Additive changes (new optional fields with safe defaults in `firebaseTo*()` helpers, new path
  segments that existing code ignores) are not breaking and never require a migration.
- Every breaking change, before or after launch, documents the new shape in
  `docs/database-schema.md`, keeping its OKF frontmatter accurate.
- Every breaking change, before or after launch, **keeps the test fixtures working**: update
  the sample data the `/test-user` page and `scripts/seed-staging.mjs` load
  (`src/server/test-user/staging-profiles.ts`), and any other seed or fixture data, to the new
  shape in the same PR.

Before launch, stored data was ephemeral, which is why older notes in `docs/database-schema.md`
say a change needed no migration.

### From Launch

Once real user data is stored in production:

- **Never make a breaking schema change without a migration**, except under the owner-only
  exception below.
- Before merging a breaking schema change, provide a migration script (unless the owner-only
  exception applies) in `scripts/migrations/` that reads the old data shape and writes it in
  the new shape. The script must be idempotent (safe to run multiple times) and must not delete
  old data until the migration is verified complete.
- Document the migration in `docs/database-schema.md` alongside the schema change.
- **Owner-only exception**, only while the status line says `(owner-only data)`, only for data
  under `users/{uid}` (all that export and restore cover), and only if the owner agrees in the
  PR and confirms that production holds no one else's data (quote their words in a PR comment):
  a breaking change may ship a manual path in place of a migration script. The PR gives the
  exact edits to make to `data` in an export file, or commits a small script under
  `scripts/export-edits/`, with a spec, that turns an old export file into a new one and never
  touches the database. It leaves `DATA_EXPORT_VERSION` alone, so the new release still accepts
  the edited file. `docs/database-schema.md` records the edits or names the script with the
  change. The steps, in this order:
  1. Before the merge, the owner opens the pages the change affects on the current release,
     notes their figures and checks that any month that has ended shows as closed: the restore
     undoes a close made after the export. Then they export their data (**Export my data** on
     /profile). The file is also the
     backup. If the export is refused as too large, the change needs a migration script
     instead.
  2. Merge only when the owner is ready. Order any database-rules change around the merge as
     [Deploying to production](../../../docs/database-rules-deployment.md#deploying-to-production)
     says. Close every other tab and device before the export, and between the export and the
     restore use neither the app (beyond step 3) nor its MCP tools: anything written then is
     lost.
  3. Once production runs the new release, apply the edits to a copy of the file, restore it
     (**Restore from a file…** on /profile), and check that the affected pages show the figures
     noted in step 1. Opening the app may first write to the old-shape data (closing an ended
     month, say); the restore replaces it. If the restore is refused (it then writes nothing) or
     the data reads wrong, fix the copy and restore again. If that can't be done quickly, revert
     the PR on `main`, revert any rules it deployed, and restore the untouched backup once the
     old release is live.
- The long-term answer is versioned data folders, where the server upgrades all of a user's
  data at once (#744). Until that is live, the rules here apply.
