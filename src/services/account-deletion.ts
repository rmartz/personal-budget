import {
  ACCOUNT_DELETION_CONFIRMATION,
  type AccountDeletionResult,
} from "@/lib/account-deletion";
import { fetchApi } from "@/services/api-fetch";

/**
 * Asks `/api/account` to delete the account the ID token names, with all its
 * data. The token, not the session cookie, names the user. After a failed
 * deletion the account is disabled, so retry with the same token: a fresh
 * one can no longer be issued.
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
