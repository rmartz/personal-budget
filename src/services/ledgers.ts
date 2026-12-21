import { todayCalendarDay } from "@/lib/dates";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import type { CreateLedgerInput, Ledger, UpdateLedgerInput } from "@/lib/types";
import { fetchApi } from "@/services/api-fetch";

/**
 * Client access to budget ledgers. The UI talks to the `/api/ledgers` BE
 * endpoints (which own the Firebase Admin SDK and, in future, read-time schema
 * migrations) rather than Firebase directly. The authenticated user is derived
 * server-side from the session cookie, so these functions take no `uid`.
 */

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  const response = await fetchApi(input, { ...init, headers });
  if (!response.ok) {
    throw new Error(`Ledger request failed: ${String(response.status)}`);
  }
  return response.json() as Promise<T>;
}

export async function getLedgers(): Promise<Ledger[]> {
  return (await requestJson<{ ledgers: Ledger[] }>("/api/ledgers")).ledgers;
}

/** A ledger to add, with the key its dialog made for it (`useRecordKey`). */
export type NewLedger = CreateLedgerInput & { id: string };

/**
 * Adds the ledger at its key. Sent again with the same key, the API answers
 * with the ledger already there instead of adding another.
 */
export async function createLedger(data: NewLedger): Promise<Ledger> {
  const { ledger } = await requestJson<{ ledger: BudgetLedger }>(
    "/api/ledgers",
    { method: "POST", body: JSON.stringify(data) },
  );
  // A just-created ledger has no transactions yet.
  return { ...ledger, cashBalance: 0, investmentBalance: 0 };
}

export async function updateLedger(
  id: string,
  data: UpdateLedgerInput,
): Promise<void> {
  await requestJson<{ ledger: BudgetLedger }>(
    `/api/ledgers/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      // A new cash cap applies from today, in the user's timezone, on.
      body: JSON.stringify(
        data.cashCap === undefined
          ? data
          : { ...data, changedOn: todayCalendarDay() },
      ),
    },
  );
}

export async function deleteLedger(id: string): Promise<void> {
  const response = await fetchApi(`/api/ledgers/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(`Ledger request failed: ${String(response.status)}`);
  }
}
