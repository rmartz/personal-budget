import type { BillEntry, BillHistory } from "@/lib/bills/bill-entry";
import type { CalendarDay } from "@/lib/dates";
import { throwForFailedResponse } from "@/lib/http/request-refused-error";
import { fetchApi } from "@/services/api-fetch";

/**
 * Client reads of every Ledger's Bills through `/api/bills` (#1291). The user
 * is derived server-side from the session cookie. `postedThrough` is the
 * browser's today (#1157).
 */
export async function getBills(
  postedThrough: CalendarDay,
): Promise<BillEntry[]> {
  const query = new URLSearchParams({ postedThrough });
  const response = await fetchApi(`/api/bills?${query.toString()}`);
  throwForFailedResponse(response, "Bills request");
  return ((await response.json()) as { bills: BillEntry[] }).bills;
}

/** One Bill with its payments, or `null` if there is no such Bill. */
export async function getBillHistory(
  id: string,
  postedThrough: CalendarDay,
): Promise<BillHistory | null> {
  const query = new URLSearchParams({ postedThrough });
  const response = await fetchApi(
    `/api/bills/${encodeURIComponent(id)}?${query.toString()}`,
  );
  if (response.status === 404) return null;
  throwForFailedResponse(response, "Bill request");
  return (await response.json()) as BillHistory;
}
