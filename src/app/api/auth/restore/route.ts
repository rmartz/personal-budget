import { FirebaseAuthError } from "firebase-admin/auth";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { SESSION_COOKIE_NAME } from "@/lib/auth-constants";
import { getAdminAuth } from "@/lib/firebase/admin";

// A session cookie that no longer stands for a signed-in user. Any other
// error (a missing admin credential, say) keeps surfacing as a 500.
const SESSION_REJECTION_CODES = new Set([
  "auth/argument-error",
  "auth/session-cookie-expired",
  "auth/session-cookie-revoked",
  "auth/user-disabled",
  "auth/user-not-found",
]);

/**
 * Signs the browser's Firebase client back in from a valid server session.
 * iOS Safari can lose the client's own sign-in (its stored user) while the
 * session cookie is still good; without this the pages would treat the user as
 * signed out (#1162). Returns a custom token for the session's user, or 401
 * when there is no valid session.
 */
export async function POST() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (sessionCookie === undefined || sessionCookie.length === 0) {
    return NextResponse.json({ error: "No session" }, { status: 401 });
  }

  let uid: string;
  try {
    const claims = await getAdminAuth().verifySessionCookie(
      sessionCookie,
      true,
    );
    uid = claims.uid;
  } catch (error) {
    if (
      error instanceof FirebaseAuthError &&
      SESSION_REJECTION_CODES.has(error.code)
    ) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    }
    throw error;
  }

  const token = await getAdminAuth().createCustomToken(uid);
  return NextResponse.json({ token });
}
