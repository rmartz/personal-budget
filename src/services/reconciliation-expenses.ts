import { getDatabase, push, ref, remove, set, update } from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import type { NewSetupRecord } from "@/lib/firebase/schema/created-month";
import {
  type FirebaseReconciliationExpense,
  type ReconciliationExpense,
  reconciliationExpenseToFirebase,
} from "@/lib/firebase/schema/reconciliation-expenses";
import { fetchApi } from "@/services/api-fetch";

function db() {
  return getDatabase(getClientApp());
}

function reconciliationExpensesRef(uid: string) {
  return ref(db(), `users/${uid}/reconciliationExpenses`);
}

function reconciliationExpenseRef(uid: string, id: string) {
  return ref(db(), `users/${uid}/reconciliationExpenses/${id}`);
}

/**
 * Loads the caller's reconciliation expenses from the `/api/reconciliation-expenses`
 * endpoint, which reads through the shared server data layer. The
 * authenticated user comes from the session cookie, so this takes no `uid`.
 */
export async function getReconciliationExpenses(): Promise<
  ReconciliationExpense[]
> {
  const response = await fetchApi("/api/reconciliation-expenses");
  if (!response.ok) {
    throw new Error(
      `Reconciliation expenses request failed: ${String(response.status)}`,
    );
  }
  const body = (await response.json()) as { expenses: ReconciliationExpense[] };
  return body.expenses;
}

export async function createReconciliationExpense(
  uid: string,
  data: NewSetupRecord<ReconciliationExpense>,
): Promise<ReconciliationExpense> {
  const newRef = push(reconciliationExpensesRef(uid));
  if (!newRef.key) {
    throw new Error("Failed to generate reconciliation expense key");
  }
  await set(newRef, reconciliationExpenseToFirebase(data));
  return { id: newRef.key, ...data };
}

export async function updateReconciliationExpense(
  uid: string,
  id: string,
  data: Partial<Omit<ReconciliationExpense, "id">>,
): Promise<void> {
  const updates: Partial<
    Omit<FirebaseReconciliationExpense, "cardId" | "payingAccountId"> & {
      cardId: string | null;
      payingAccountId: string | null;
    }
  > = {};
  // Passed as undefined, the card or account is cleared: RTDB removes a key
  // set to null.
  if ("cardId" in data) {
    updates.cardId = data.cardId ?? null;
  }
  if ("payingAccountId" in data) {
    updates.payingAccountId = data.payingAccountId ?? null;
  }
  if (data.isFixed !== undefined) {
    updates.isFixed = data.isFixed;
  }
  if (data.name !== undefined) {
    updates.name = data.name;
  }
  if (data.typicalAmount !== undefined) {
    updates.typicalAmount = data.typicalAmount;
  }
  await update(reconciliationExpenseRef(uid, id), updates);
}

export async function deleteReconciliationExpense(
  uid: string,
  id: string,
): Promise<void> {
  await remove(reconciliationExpenseRef(uid, id));
}
