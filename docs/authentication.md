---
type: Reference
title: Authentication and Sessions
description: How sign-in is held across the Firebase client and the server's session cookie, how a lost client sign-in is restored, the same-site Google sign-in handler with the OAuth settings it needs, what happens when Google sign-in uses the address of an existing password account, and how an account and all its data are deleted.
resource: src/components/auth/AuthProvider/AuthProvider.tsx
tags: [auth, firebase, session, google, ios-safari]
---

# Authentication and Sessions

A signed-in user is held in two places:

- **The server's session cookie** (`session`, httpOnly), minted at `POST /api/auth/session` from the client's Firebase ID token. The middleware (`src/middleware.ts`) checks it and sends a request without a valid one to `/sign-in`. The landing and sign-in pages are served without one, and the privacy policy and terms (`src/lib/legal-paths.ts`) skip the check, so they read the same signed in or out.
- **The browser's Firebase client sign-in**, which the pages read through `AuthProvider` (`onAuthStateChanged`) for the user's uid and ID tokens.

## The session cookie

Its settings are in `src/server/auth/session-cookie.ts`:

- **`sameSite: "lax"`.** A `strict` cookie is left off a navigation that arrives from another site or app, such as a link in Messages or Mail. The middleware would then send a signed-in user to sign-in (#1162).
- **14-day life**, the longest Firebase allows.
- **Renewed while in use.** On a page load with a signed-in client, `renewServerSessionIfDue` (`src/services/auth-session.ts`) swaps a fresh ID token for a new cookie, at most once a day. It records the time in `localStorage` (`sessionRenewedAt`). A user who opens the app at least every two weeks stays signed in.

## Restoring a lost client sign-in

iOS Safari can drop the client's stored Firebase sign-in while the cookie is still valid. When `AuthProvider`'s first report has no user, it calls `POST /api/auth/restore`. That endpoint verifies the session cookie and returns a Firebase custom token, which the client signs in with. Only when there is no valid session does the app show the user as signed out.

Only the first report is restored. A later `null`, after a deliberate sign-out, is not. Minting custom tokens needs no extra IAM permission: the admin SDK signs them with the service-account key it already holds.

## Same-site Google sign-in

Google sign-in uses `signInWithPopup` through Firebase's auth handler. On a `*.firebaseapp.com` handler, iOS Safari partitions the handler's storage, and sign-in ends on Firebase's "missing initial state" page. So on the app's own hosts (`budget.reedmartz.com` and its subdomains), the client's `authDomain` is the page's own host (`authDomainForHost`, `src/lib/firebase/auth-domain.ts`). `next.config.ts` rewrites `/__/auth/*` to the configured `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, and the middleware lets those paths through. Local hosts keep the configured `*.firebaseapp.com` domain.

### Settings each host needs

These are console settings that the repository owner manages:

- **Google OAuth client** (Google Cloud console → APIs & Services → Credentials, the project's "Web client"), **Authorized redirect URIs**: `https://<host>/__/auth/handler` for each host. Google allows no wildcards, so each PR preview host needs its own entry.
  - Production (`personal-budget-7d028`): `https://budget.reedmartz.com/__/auth/handler`
  - Staging (`personal-budget-staging-a99af`): `https://staging.budget.reedmartz.com/__/auth/handler`, plus `https://pr-<N>.preview.budget.reedmartz.com/__/auth/handler` for each preview that should offer Google sign-in.
- **Firebase Authentication → Settings → Authorized domains**: `budget.reedmartz.com` in each project. A listed domain also covers its subdomains.

A host whose redirect URI is missing fails Google sign-in with `redirect_uri_mismatch`. Email and password sign-in is unaffected.

### One email, two sign-in methods

The app doesn't verify email addresses. With Firebase's default setting of one account per email address, signing in with Google using the address of an existing, unverified email and password account takes over that account and removes its password sign-in. The data is kept, and "Forgot password" restores the password.

## Signing out

`signOut` (`src/services/auth.ts`) records the sign-out in `localStorage` (`signedOut`) before it signs the client out. While that is set, the session is never restored, so a sign-out whose cookie deletion failed is not undone on the next load. The next successful sign-in or renewal clears it.

## Deleting an account

`DELETE /api/account` (`src/app/api/account/route.ts`, logic in `src/server/auth/account-deletion.ts`) deletes the caller's account. The caller is named by a Firebase ID token in the `Authorization` header, never by the session cookie, and the body must be `{ "confirm": "delete" }`.

- **Recent sign-in.** An active account needs an unrevoked token from a password or Google sign-in under five minutes old, else 403. The Admin SDK has no such rule, so the route enforces it. A custom-token sign-in doesn't count: that is how a lost client sign-in is restored from the session cookie, which proves nothing about who is at the device. The one exception is the local test user of the request's own `<name>.localhost` host under `next dev` on staging, whose only sign-in is a custom token. The profile page's dialog asks for the password or opens Google's popup, or for any other sign-in asks the user to sign out and back in.
- **Order.** (0) Record the deletion at `accountDeletions/{uid}` (`startedAt`). (1) Disable the Auth user and revoke its refresh tokens, so nobody can sign in to a half-deleted account. If this fails while the account is still active, nothing has been deleted, so the record is withdrawn and the user can go on writing. If Auth is down the withdrawal can fail too, and the record then waits for a retry or the finishing script. A concurrent request that has disabled the account puts the record back before it removes any data. (2) Remove `users/{uid}`. (3) Delete the Auth user, then remove `users/{uid}` once more: the rules don't bind the server, so this catches data another request wrote in the meantime. (4) Mark the record `finishedAt` and clear the session cookie. Each step is tried three times within the request, waiting 250 ms and then 1 s, and is safe to repeat; a missing Auth user counts as already deleted.
- **Writes stop at step 0.** The database rules refuse client writes under `users/{uid}` while its deletion record exists. Server routes (restore, MCP tools) don't read the record. They stop at step 1, when `checkRevoked` starts refusing the account's tokens. A long request verified before that, such as a large restore, could still land after step 3. The finishing script catches it, since it finishes again any finished record whose data has come back, and this gap is accepted. The Realtime Database never checks whether a token is revoked or its user disabled, so without this a tab or device still holding an unexpired token (up to an hour) could write data back after the deletion. A finished record stays until the finishing script prunes it, at least a day later.
- **Retry.** Once a deletion has begun and the Auth user is disabled or gone, the record lets a retry finish with any unexpired token for that uid, revoked or not. While the account is still active (step 1 failed), a retry needs a recent sign-in like the first try, so an old token can't use the record. Every other route verifies tokens and cookies with `checkRevoked`, so they refuse a revoked token. The profile page holds the token of a failed try for the retry, and asks for a fresh one if that has expired. A deletion that still fails is reported to Sentry with the uid only.
- **Finishing without the user.** A disabled account can't get a fresh token, so if the user doesn't retry within the hour, the deletion waits for the owner's `scripts/finish-account-deletions.mjs`. The owner runs its dry run from time to time (`--project=<id>`), and `--apply` to carry it out. It finishes every unfinished record, finishes again any finished record whose data has come back, and prunes records finished over a day ago. A uid that fails is reported and the rest go on. Until then, signing in to that account, by email or Google, fails with `auth/user-disabled`, and the sign-in page says the account is being deleted (the deletion is the only thing that disables an account). Finishing it without the owner is #1276. `--project` must match both `FIREBASE_PROJECT_ID` and the database URL. `.env.local` holds staging's credentials, so for production the owner passes `--env-file` a file of production's own. Agents never run it against production.
- **Third-party data.** The app never calls Sentry's `setUser` and records no session replays, but two kinds of event name the user by uid: a report of records that couldn't be read (`src/lib/firebase/unreadable-records.ts`) and a failed deletion. An error's message or URL can also carry a record id, and a Firebase warning logged before an error can carry the uid in its path. Each page load also sends a release-health session (browser type, release, times), with no user on it. Deleting an account doesn't remove these events, as the [privacy policy](../src/components/legal/PrivacyPolicy/PrivacyPolicy.copy.ts) says; they expire with Sentry's retention. Any analytics added later (#523) needs its own deletion path.
