import {
  ACCOUNT_DELETION_CONFIRMATION,
  type AccountDeletionResult,
} from "@/lib/account-deletion";
import { fetchApi } from "@/services/api-fetch";

/**
 * Asks `/api/account` to delete the account the ID token names, with all its
 * data. The token, not the session cookie, names the user.
 */
export async function requestAccountDeletion(
  idToken: string,
): Promise<AccountDeletionResult> {
  try {
    const response = await fetchApi("/api/account", {
      body: JSON.stringify({ confirm: ACCOUNT_DELETION_CONFIRMATION }),
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      method: "DELETE",
    });
    if (response.ok) return "deleted";
    // 403: the sign-in is too old. 401: the token was refused, such as one
    // revoked by a sign-out elsewhere. Signing in again fixes either.
    if (response.status === 401 || response.status === 403) {
      return "sign-in-required";
    }
    return "failed";
  } catch {
    return "failed";
  }
}

export interface AccountDeletionAttempt {
  /** The token to hold for the next try: set only after a failed one. */
  held: string | undefined;
  result: AccountDeletionResult;
}

/**
 * Deletes the account with the token a failed try left `held`, or else a
 * fresh one. A failed try may leave the account disabled, so that no fresh
 * token can be issued and a retry must reuse the held one. If the held token
 * has expired a fresh one is tried, which only an account still active gets.
 */
export async function deleteAccountWithToken(
  held: string | undefined,
  getFreshToken: () => Promise<string>,
): Promise<AccountDeletionAttempt> {
  const attempt = async (token: string) => {
    const result = await requestAccountDeletion(token);
    return { held: result === "failed" ? token : undefined, result };
  };
  if (held !== undefined) {
    const outcome = await attempt(held);
    if (outcome.result !== "sign-in-required") return outcome;
  }
  let token: string;
  try {
    token = await getFreshToken();
  } catch {
    return { held: undefined, result: "failed" };
  }
  return attempt(token);
}
