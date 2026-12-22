// The longest life Firebase allows a session cookie. The client renews it from
// a fresh ID token while the app is in use (`renewServerSessionIfDue`), so a
// user who opens the app at least every two weeks stays signed in.
export const SESSION_EXPIRY_MS = 60 * 60 * 24 * 14 * 1000;

/**
 * The session cookie's settings. `lax`, not `strict`: a strict cookie is left
 * off a navigation that arrives from another site or app (a link in Messages
 * or Mail), so the middleware would send a signed-in user to sign-in (#1162).
 * Lax still keeps it off cross-site POSTs and subresource requests.
 */
export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: maxAgeSeconds,
    path: "/",
  };
}
