import { type DecodedIdToken, FirebaseAuthError } from "firebase-admin/auth";

import { getAdminAuth, getAdminDatabase } from "@/lib/firebase/admin";
import { userRootPath } from "@/server/data/user-root";

/** How recently the user must have signed in to delete an active account. */
export const RECENT_SIGN_IN_MS = 5 * 60 * 1000;

export type AccountDeletionAuthorization =
  | { kind: "authorized"; uid: string }
  | { kind: "recent-sign-in-required" }
  | { kind: "unauthorized" };

function isUserNotFound(error: unknown): boolean {
  return (
    error instanceof FirebaseAuthError && error.code === "auth/user-not-found"
  );
}

async function decodeIdToken(
  idToken: string,
  checkRevoked: boolean,
): Promise<DecodedIdToken | undefined> {
  try {
    return await getAdminAuth().verifyIdToken(idToken, checkRevoked);
  } catch {
    return undefined;
  }
}

/**
 * Decides whether an ID token may delete its own account.
 *
 * An active account needs an unrevoked token from a sign-in in the last five
 * minutes. Deletion first disables the account and revokes its tokens, so a
 * retry after a failed step comes with a revoked token for a disabled
 * account: that token may still finish the deletion it began. This is the one
 * place a revoked token is accepted; every other route verifies with
 * `checkRevoked` and refuses it. A token whose Auth user is already gone may
 * only clear what is left under its own uid.
 */
export async function authorizeAccountDeletion(
  idToken: string,
  now: Date,
): Promise<AccountDeletionAuthorization> {
  const decoded = await decodeIdToken(idToken, false);
  if (!decoded) {
    return { kind: "unauthorized" };
  }
  const { uid } = decoded;
  let disabled: boolean;
  try {
    ({ disabled } = await getAdminAuth().getUser(uid));
  } catch (error) {
    if (isUserNotFound(error)) {
      return { kind: "authorized", uid };
    }
    throw error;
  }
  if (disabled) {
    return { kind: "authorized", uid };
  }
  if (!(await decodeIdToken(idToken, true))) {
    return { kind: "unauthorized" };
  }
  if (now.getTime() - decoded.auth_time * 1000 > RECENT_SIGN_IN_MS) {
    return { kind: "recent-sign-in-required" };
  }
  return { kind: "authorized", uid };
}

/**
 * Deletes the user's account: their whole data tree and their Auth user. The
 * account is disabled and its tokens revoked first, so if a later step fails
 * nobody can sign in to a half-deleted account, and other devices are
 * signed out. Every step is safe to repeat, so a failed deletion is retried
 * by calling this again.
 */
export async function deleteAccount(uid: string): Promise<void> {
  const path = userRootPath(uid);
  const auth = getAdminAuth();
  try {
    await auth.updateUser(uid, { disabled: true });
    await auth.revokeRefreshTokens(uid);
  } catch (error) {
    if (!isUserNotFound(error)) {
      throw error;
    }
  }
  await getAdminDatabase().ref(path).remove();
  try {
    await auth.deleteUser(uid);
  } catch (error) {
    if (!isUserNotFound(error)) {
      throw error;
    }
  }
}
