import { userRootPath } from "@/server/data/user-root";

/**
 * The server's record of an account deletion, at `accountDeletions/{uid}`.
 * Only the server reads or writes it. While it exists the database rules
 * refuse writes to `users/{uid}`, so it is kept after the deletion finishes:
 * a token still held on another device can't write data back. It holds only
 * the uid (its key) and times. `scripts/finish-account-deletions.mjs` reads
 * the same shape.
 */
export interface AccountDeletionRecord {
  /** ISO timestamp of the first request to delete the account. */
  startedAt: string;
  /** ISO timestamp of when the data and Auth user were both gone. */
  finishedAt?: string;
}

/** The path of the deletion record for `uid`. */
export function accountDeletionPath(uid: string): string {
  // userRootPath refuses a uid that isn't a single database key.
  userRootPath(uid);
  return `accountDeletions/${uid}`;
}
