import { getDatabase, ref, remove, update } from "firebase/database";

import type { CreateAccountBody } from "@/lib/accounts/schema";
import { getClientApp } from "@/lib/firebase/client";
import type {
  FirebaseReconciliationAccount,
  ReconciliationAccount,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import { fetchApi } from "@/services/api-fetch";

function db() {
  return getDatabase(getClientApp());
}

function reconciliationAccountRef(uid: string, id: string) {
  return ref(db(), `users/${uid}/reconciliationAccounts/${id}`);
}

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
  input: CreateAccountBody,
): Promise<void> {
  const response = await fetchApi("/api/reconciliation-accounts", {
    body: JSON.stringify(input),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (
    response.status === 409 &&
    input.startingBalance !== undefined &&
    (await isMonthClosedResponse(response))
  ) {
    throw new MonthClosedError(input.startingBalance.month);
  }
  if (!response.ok) {
    throw new Error(
      `Creating the reconciliation account failed: ${String(response.status)}`,
    );
  }
}

// A 409 also answers a key that names a record that can't be read.
async function isMonthClosedResponse(response: Response): Promise<boolean> {
  const body = (await response.json()) as { error?: unknown };
  return body.error === "closed";
}

/** Updates the given fields. An undefined `targetFloat` removes the stored one. */
export async function updateReconciliationAccount(
  uid: string,
  id: string,
  data: Partial<Omit<ReconciliationAccount, "id">>,
): Promise<void> {
  const updates: Partial<Omit<FirebaseReconciliationAccount, "targetFloat">> & {
    targetFloat?: number | null;
  } = {};
  if (data.name !== undefined) {
    updates.name = data.name;
  }
  if (data.tier !== undefined) {
    updates.tier = data.tier;
  }
  if ("targetFloat" in data) {
    // RTDB deletes a key written as null.
    updates.targetFloat = data.targetFloat ?? null;
  }
  await update(reconciliationAccountRef(uid, id), updates);
}

export async function deleteReconciliationAccount(
  uid: string,
  id: string,
): Promise<void> {
  await remove(reconciliationAccountRef(uid, id));
}
