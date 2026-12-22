import { signInWithCustomToken, type User } from "firebase/auth";

import { getClientAuth } from "@/lib/firebase/client";
import { fetchApi } from "@/services/api-fetch";

// When this browser last sent the server a fresh ID token for a new session
// cookie. Renewing at most daily keeps the 14-day cookie alive while the app
// is in use without a request on every page load.
const RENEWED_AT_KEY = "sessionRenewedAt";
const RENEW_INTERVAL_MS = 24 * 60 * 60 * 1000;

// Set by a deliberate sign-out, cleared by the next sign-in. While it is set
// the session is never restored, so a sign-out whose cookie deletion failed
// (offline, say) is not quietly undone on the next load.
const SIGNED_OUT_KEY = "signedOut";

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string | undefined): void {
  try {
    if (value === undefined) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage refused: nothing more can be done here.
  }
}

/** Records a deliberate sign-out, so the session is not restored after it. */
export function noteSignedOut(): void {
  writeStored(SIGNED_OUT_KEY, "1");
}

function readRenewedAt(): number | undefined {
  const stored = readStored(RENEWED_AT_KEY);
  return stored === null ? undefined : Number(stored);
}

function noteSessionRenewed(): void {
  writeStored(RENEWED_AT_KEY, String(Date.now()));
  writeStored(SIGNED_OUT_KEY, undefined);
}

/**
 * Swaps the user's ID token for a new httpOnly session cookie. Resolves to
 * whether the server accepted it.
 */
export async function exchangeIdTokenForSession(user: User): Promise<boolean> {
  const idToken = await user.getIdToken();
  const response = await fetchApi("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (response.ok) noteSessionRenewed();
  return response.ok;
}

/**
 * Renews the session cookie if it was last renewed over a day ago, so a user
 * who keeps using the app is never signed out when the cookie's 14 days run
 * out. A failure is ignored: the current cookie stays as it is.
 */
export async function renewServerSessionIfDue(user: User): Promise<void> {
  const renewedAt = readRenewedAt();
  if (renewedAt !== undefined && Date.now() - renewedAt < RENEW_INTERVAL_MS) {
    return;
  }
  try {
    await exchangeIdTokenForSession(user);
  } catch {
    // Offline, or the token couldn't refresh: try again on a later load.
  }
}

interface RestoreResponseBody {
  token: string;
}

/**
 * Signs the Firebase client back in from the server's session cookie, for when
 * the browser has lost its own stored sign-in (#1162). Resolves to whether it
 * signed in; `false` when there is no valid session, the request fails, or
 * the user signed out here. Renews the session it restores, since a browser
 * that keeps losing its sign-in would otherwise never renew it.
 */
export async function restoreClientSession(): Promise<boolean> {
  if (readStored(SIGNED_OUT_KEY) !== null) return false;
  try {
    const response = await fetchApi("/api/auth/restore", { method: "POST" });
    if (!response.ok) return false;
    const { token } = (await response.json()) as RestoreResponseBody;
    const { user } = await signInWithCustomToken(getClientAuth(), token);
    void renewServerSessionIfDue(user);
    return true;
  } catch {
    return false;
  }
}
