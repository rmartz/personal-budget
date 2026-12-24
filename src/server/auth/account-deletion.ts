import * as Sentry from "@sentry/nextjs";
import { type DecodedIdToken, FirebaseAuthError } from "firebase-admin/auth";

import { formatIsoTimestamp } from "@/lib/dates";
import { getAdminAuth, getAdminDatabase } from "@/lib/firebase/admin";
import { accountDeletionPath } from "@/server/auth/account-deletion-record";
import { userRootPath } from "@/server/data/user-root";

/** How recently the user must have signed in to delete an active account. */
export const RECENT_SIGN_IN_MS = 5 * 60 * 1000;

/** The waits before each retry of a deletion step within one request. */
const RETRY_DELAYS_MS = [250, 1000] as const;

/** How many times each deletion step is tried within one request. */
export const DELETION_STEP_ATTEMPTS = RETRY_DELAYS_MS.length + 1;

export type AccountDeletionAuthorization =
  | { kind: "authorized"; uid: string }
  | { kind: "recent-sign-in-required" }
  | { kind: "unauthorized" };

export interface AccountDeletionOptions {
  /**
   * The uid of the local test user this request's host belongs to, under
   * `next dev` on staging only. A custom-token sign-in counts as a sign-in
   * only for that user, whose sole sign-in it is: otherwise it is a restored
   * session, which proves nothing about who is at the device now.
   */
  localTestUserUid: string | undefined;
  now: Date;
}

export interface DeleteAccountOptions {
  /** Reads the time for the record's timestamps. */
  clock?: () => Date;
  /** The waits before each retry of a step; tests pass zeros. */
  retryDelaysMs?: readonly number[];
}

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

/** Whether the account's deletion has begun. */
async function hasDeletionRecord(uid: string): Promise<boolean> {
  const snapshot = await getAdminDatabase().ref(accountDeletionPath(uid)).get();
  return snapshot.exists();
}

/** Whether the account's Auth user is disabled or already deleted. */
async function isDisabledOrGone(uid: string): Promise<boolean> {
  try {
    return (await getAdminAuth().getUser(uid)).disabled;
  } catch (error) {
    if (isUserNotFound(error)) return true;
    throw error;
  }
}

/**
 * Decides whether an ID token may delete its own account.
 *
 * Once a deletion has begun and the account is disabled, its record lets the
 * account's token finish it even though the token is then revoked: this is
 * the one place a revoked token is accepted, and every other route refuses
 * it. While the account is still active a retry needs a fresh sign-in like
 * the first try, so an old token can't use the record. Otherwise the account
 * must be active, the token unrevoked, and the sign-in from the last five
 * minutes, by password or Google: a restored session's custom-token sign-in
 * doesn't count.
 */
export async function authorizeAccountDeletion(
  idToken: string,
  { localTestUserUid, now }: AccountDeletionOptions,
): Promise<AccountDeletionAuthorization> {
  const decoded = await decodeIdToken(idToken, false);
  if (!decoded) {
    return { kind: "unauthorized" };
  }
  const { uid } = decoded;
  if ((await hasDeletionRecord(uid)) && (await isDisabledOrGone(uid))) {
    return { kind: "authorized", uid };
  }
  if (!(await decodeIdToken(idToken, true))) {
    return { kind: "unauthorized" };
  }
  const isCustom = decoded.firebase.sign_in_provider === "custom";
  if (
    (isCustom && uid !== localTestUserUid) ||
    now.getTime() - decoded.auth_time * 1000 > RECENT_SIGN_IN_MS
  ) {
    return { kind: "recent-sign-in-required" };
  }
  return { kind: "authorized", uid };
}

/**
 * Removes the deletion record of an account still active after disabling it
 * failed. Nothing has been deleted yet, and the record would otherwise keep
 * the rules refusing every write by a user who can still sign in. Best
 * effort: if it fails, the finishing script completes the deletion.
 */
async function withdrawWhileActive(uid: string): Promise<void> {
  try {
    if (!(await isDisabledOrGone(uid))) {
      await getAdminDatabase().ref(accountDeletionPath(uid)).remove();
    }
  } catch {
    // The deletion stays recorded; the error being thrown is reported.
  }
}

async function withRetries(
  step: () => Promise<void>,
  delaysMs: readonly number[],
): Promise<void> {
  for (const delayMs of [...delaysMs, undefined]) {
    try {
      await step();
      return;
    } catch (error) {
      if (delayMs === undefined) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function ignoringMissingUser(step: () => Promise<unknown>) {
  try {
    await step();
  } catch (error) {
    if (!isUserNotFound(error)) throw error;
  }
}

/**
 * Deletes the user's account: their whole data tree and their Auth user.
 *
 * First it records the deletion under `accountDeletions/{uid}`, which the
 * database rules read to refuse any further write to the user's data, and
 * which lets a retry finish the deletion. Then it disables the account and
 * revokes its tokens, so nobody can sign in to a half-deleted account (if
 * that fails while the account is still active, the record is withdrawn,
 * since nothing has been deleted yet). Then it removes
 * the data and deletes the Auth user. The rules don't bind the server, so the
 * data is removed once more after that, to catch a write another request
 * made in the meantime. Each step is tried a few times and is safe to repeat.
 * A deletion that still fails is reported to Sentry (by uid only), and is
 * finished by a retry or by `scripts/finish-account-deletions.mjs`.
 */
export async function deleteAccount(
  uid: string,
  {
    clock = () => new Date(),
    retryDelaysMs = RETRY_DELAYS_MS,
  }: DeleteAccountOptions = {},
): Promise<void> {
  const dataPath = userRootPath(uid);
  const auth = getAdminAuth();
  const recordRef = getAdminDatabase().ref(accountDeletionPath(uid));
  const retry = (step: () => Promise<void>) => withRetries(step, retryDelaysMs);
  const removeData = () =>
    retry(() => getAdminDatabase().ref(dataPath).remove());
  const ensureRecord = async () => {
    if (!(await hasDeletionRecord(uid))) {
      await retry(() =>
        recordRef.set({ startedAt: formatIsoTimestamp(clock()) }),
      );
    }
  };
  try {
    await ensureRecord();
    try {
      await retry(() =>
        ignoringMissingUser(async () => {
          await auth.updateUser(uid, { disabled: true });
          await auth.revokeRefreshTokens(uid);
        }),
      );
    } catch (error) {
      await withdrawWhileActive(uid);
      throw error;
    }
    // A concurrent request whose own disabling failed may have withdrawn the
    // record; put it back before any data goes.
    await ensureRecord();
    await removeData();
    await retry(() => ignoringMissingUser(() => auth.deleteUser(uid)));
    await removeData();
    await retry(() =>
      recordRef.update({ finishedAt: formatIsoTimestamp(clock()) }),
    );
  } catch (error) {
    Sentry.captureException(error, {
      extra: { uid },
      tags: { operation: "account-deletion" },
    });
    throw error;
  }
}
