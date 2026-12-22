---
type: Reference
title: Authentication and Sessions
description: How sign-in is held across the Firebase client and the server's session cookie, how a lost client sign-in is restored, and the same-site Google sign-in handler with the OAuth settings it needs.
resource: src/components/auth/AuthProvider/AuthProvider.tsx
tags: [auth, firebase, session, google, ios-safari]
---

# Authentication and Sessions

A signed-in user is held in two places:

- **The server's session cookie** (`session`, httpOnly), minted at `POST /api/auth/session` from the client's Firebase ID token. The middleware (`src/middleware.ts`) checks it on every page and sends a request without a valid one to `/sign-in`.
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

Google sign-in uses `signInWithPopup` through Firebase's auth handler. On a `*.firebaseapp.com` handler, iOS Safari partitions the handler's storage, and sign-in ends on Firebase's "missing initial state" page. So on the app's own hosts (`budget.reedmartz.com` and its subdomains), the client's `authDomain` is the page's own host (`authDomainForHost`, `src/lib/firebase/auth-domain.ts`). `next.config.ts` rewrites `/__/auth/*` and `/__/firebase/*` to the configured `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, and the middleware lets those paths through. Local hosts keep the configured `*.firebaseapp.com` domain.

### Settings each host needs

These are console settings that the repository owner manages:

- **Google OAuth client** (Google Cloud console → APIs & Services → Credentials, the project's "Web client"), **Authorized redirect URIs**: `https://<host>/__/auth/handler` for each host. Google allows no wildcards, so each PR preview host needs its own entry.
  - Production (`personal-budget-7d028`): `https://budget.reedmartz.com/__/auth/handler`
  - Staging (`personal-budget-staging-a99af`): `https://staging.budget.reedmartz.com/__/auth/handler`, plus `https://pr-<N>.preview.budget.reedmartz.com/__/auth/handler` for each preview that should offer Google sign-in.
- **Firebase Authentication → Settings → Authorized domains**: `budget.reedmartz.com` in each project. A listed domain also covers its subdomains.

A host whose redirect URI is missing fails Google sign-in with `redirect_uri_mismatch`. Email and password sign-in is unaffected.

## Signing out

`signOut` (`src/services/auth.ts`) records the sign-out in `localStorage` (`signedOut`) before it signs the client out. While that is set, the session is never restored, so a sign-out whose cookie deletion failed is not undone on the next load. The next successful sign-in or renewal clears it.
