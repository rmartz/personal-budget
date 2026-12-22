import { todayCalendarDay } from "@/lib/dates";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import { throwForFailedResponse } from "@/lib/http/request-refused-error";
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
  throwForFailedResponse(response, "Ledger request");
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
    {
      method: "POST",
      // The ledger is created, and any starting balance dated, today in the
      // user's timezone (#849).
      body: JSON.stringify({ ...data, startedOn: todayCalendarDay() }),
    },
  );
  // A just-created ledger holds only its starting balance, if any. Its cash
  // fills up to the cash cap, and the rest counts as invested, as the
  // server's balance does (#1104).
  const startingCash = data.startingCash ?? 0;
  const cashBalance =
    data.cashCap === undefined
      ? startingCash
      : Math.min(startingCash, data.cashCap);
  return {
    ...ledger,
    cashBalance,
    investmentBalance:
      (data.startingInvested ?? 0) + (startingCash - cashBalance),
  };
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
  throwForFailedResponse(response, "Ledger request");
}
