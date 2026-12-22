import { signInWithCustomToken, type User } from "firebase/auth";

import { getClientAuth } from "@/lib/firebase/client";
import { fetchApi } from "@/services/api-fetch";

// When this browser last sent the server a fresh ID token for a new session
// cookie. Renewing at most daily keeps the 14-day cookie alive while the app
// is in use without a request on every page load.
const RENEWED_AT_KEY = "sessionRenewedAt";
const RENEW_INTERVAL_MS = 24 * 60 * 60 * 1000;

function readRenewedAt(): number | undefined {
  try {
    const stored = window.localStorage.getItem(RENEWED_AT_KEY);
    return stored === null ? undefined : Number(stored);
  } catch {
    return undefined;
  }
}

function noteSessionRenewed(): void {
  try {
    window.localStorage.setItem(RENEWED_AT_KEY, String(Date.now()));
  } catch {
    // Storage refused: the next load renews again, which is harmless.
  }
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
 * signed in; `false` when there is no valid session or the request fails.
 */
export async function restoreClientSession(): Promise<boolean> {
  try {
    const response = await fetchApi("/api/auth/restore", { method: "POST" });
    if (!response.ok) return false;
    const { token } = (await response.json()) as RestoreResponseBody;
    await signInWithCustomToken(getClientAuth(), token);
    return true;
  } catch {
    return false;
  }
}
