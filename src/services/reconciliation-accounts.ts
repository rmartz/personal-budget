import type {
  CreateAccountBody,
  UpdateAccountBody,
} from "@/lib/accounts/schema";
import type { WithCreatedMonth } from "@/lib/firebase/schema/created-month";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { throwForFailedResponse } from "@/lib/http/request-refused-error";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import { fetchApi } from "@/services/api-fetch";

/**
 * Loads the caller's reconciliation accounts from the `/api/reconciliation-accounts`
 * endpoint, which reads through the shared server data layer. The
 * authenticated user comes from the session cookie, so this takes no `uid`.
 */
export async function getReconciliationAccounts(): Promise<
  ReconciliationAccount[]
> {
  const response = await fetchApi("/api/reconciliation-accounts");
  if (!response.ok) {
    throw new Error(
      `Reconciliation accounts request failed: ${String(response.status)}`,
    );
  }
  const body = (await response.json()) as { accounts: ReconciliationAccount[] };
  return body.accounts;
}

/**
 * Adds an account through the API, along with its starting balance if it has
 * one. Throws `MonthClosedError`, adding nothing, if the balance's month has
 * ended by the server's clock. Sent again with the same `id`, the API answers
 * with the account already there instead of adding another.
 */
export async function createReconciliationAccount(
  input: WithCreatedMonth<CreateAccountBody>,
): Promise<void> {
  const response = await fetchApi("/api/reconciliation-accounts", {
    body: JSON.stringify(input),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (
    response.status === 409 &&
    input.startingBalance !== undefined &&
    // A 409 also answers a key that names a record that can't be read.
    ((await response.json()) as { error?: unknown }).error === "closed"
  ) {
    throw new MonthClosedError(input.startingBalance.month);
  }
  throwForFailedResponse(response, "Creating the reconciliation account");
}

/**
 * Updates the account through the API; an undefined `targetFloat` removes the
 * stored one. A tier change also clears what names the account for a role the
 * new tier can't fill (`rolesLeaving`).
 */
export async function updateReconciliationAccount(
  id: string,
  data: UpdateAccountBody,
): Promise<void> {
  const response = await fetchApi(
    `/api/reconciliation-accounts/${encodeURIComponent(id)}`,
    {
      body: JSON.stringify(data),
      headers: { "Content-Type": "application/json" },
      method: "PATCH",
    },
  );
  throwForFailedResponse(response, "Updating the reconciliation account");
}

/** Deletes the account through the API, clearing everything that names it. */
export async function deleteReconciliationAccount(id: string): Promise<void> {
  const response = await fetchApi(
    `/api/reconciliation-accounts/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  throwForFailedResponse(response, "Deleting the reconciliation account");
}
