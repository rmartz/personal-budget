import { type NextRequest, NextResponse } from "next/server";

import { ACCOUNT_DELETION_CONFIRMATION } from "@/lib/account-deletion";
import { SESSION_COOKIE_NAME } from "@/lib/auth-constants";
import {
  authorizeAccountDeletion,
  deleteAccount,
} from "@/server/auth/account-deletion";
import { bearerTokenFrom } from "@/server/auth/resolve-identity";
import { sessionCookieOptions } from "@/server/auth/session-cookie";
import { checkTestUserHost } from "@/server/test-user/gate";
import { TEST_USER_UID_PREFIX } from "@/server/test-user/provision";

interface DeleteAccountBody {
  confirm?: unknown;
}

async function isConfirmed(request: NextRequest): Promise<boolean> {
  try {
    const body = (await request.json()) as DeleteAccountBody;
    return body.confirm === ACCOUNT_DELETION_CONFIRMATION;
  } catch {
    return false;
  }
}

/**
 * `DELETE /api/account` — deletes the caller's account: all their data and
 * their sign-in. The caller is named by a Firebase ID token in the
 * `Authorization` header, never by the session cookie, so another site can't
 * send it, and the body must confirm with `{ "confirm": "delete" }`. An
 * active account needs a sign-in from the last five minutes (403
 * `recent-sign-in-required`). A failed deletion leaves the account disabled
 * and is finished by sending the same request again.
 */
export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const token = bearerTokenFrom(request);
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await isConfirmed(request))) {
    return NextResponse.json(
      { error: "Confirm the deletion with { confirm: 'delete' }" },
      { status: 400 },
    );
  }
  const now = new Date();
  const testUser = checkTestUserHost(request.headers).name;
  const authorization = await authorizeAccountDeletion(token, {
    localTestUserUid:
      testUser === undefined ? undefined : `${TEST_USER_UID_PREFIX}${testUser}`,
    now,
  });
  if (authorization.kind === "unauthorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (authorization.kind === "recent-sign-in-required") {
    return NextResponse.json(
      { error: "Sign in again to delete your account" },
      { status: 403 },
    );
  }
  await deleteAccount(authorization.uid, now);
  const response = NextResponse.json({ status: "deleted" });
  response.cookies.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));
  return response;
}
