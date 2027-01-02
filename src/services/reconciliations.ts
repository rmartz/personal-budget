import {
  type CalendarDay,
  parseIsoTimestamp,
  todayCalendarDay,
} from "@/lib/dates";
import type { ClosedMonth } from "@/lib/firebase/schema/closed-months";
import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";
import { saveInOrder } from "@/lib/save-order";
import { fetchApi } from "@/services/api-fetch";

/**
 * Client access to a month's reconciliation inputs through
 * `/api/reconciliations/{month}`. The user is derived server-side from the
 * session cookie. `month` is `YYYY-MM`.
 */

type ClosedMonthJson = Omit<ClosedMonth, "closedAt"> & { closedAt: string };

type ReconciliationJson = Omit<
  Reconciliation,
  | "accountBalancesUpdatedAt"
  | "closed"
  | "holdingBalancesUpdatedAt"
  | "updatedAt"
> & {
  accountBalancesUpdatedAt?: Record<string, string>;
  holdingBalancesUpdatedAt?: Record<string, string>;
  closed?: ClosedMonthJson;
  updatedAt?: string;
};

/** How long a write may go unanswered before it fails, and can be retried. */
const PATCH_TIMEOUT_MS = 30_000;

function reconciliationUrl(month: string): string {
  return `/api/reconciliations/${encodeURIComponent(month)}`;
}

function entryTimesFromJson(
  times: Record<string, string>,
): Record<string, Date> {
  return Object.fromEntries(
    Object.entries(times).map(([id, at]) => [id, parseIsoTimestamp(at)]),
  );
}

function fromJson({
  accountBalancesUpdatedAt,
  closed,
  holdingBalancesUpdatedAt,
  updatedAt,
  ...rest
}: ReconciliationJson): Reconciliation {
  return {
    ...rest,
    ...(accountBalancesUpdatedAt !== undefined && {
      accountBalancesUpdatedAt: entryTimesFromJson(accountBalancesUpdatedAt),
    }),
    ...(holdingBalancesUpdatedAt !== undefined && {
      holdingBalancesUpdatedAt: entryTimesFromJson(holdingBalancesUpdatedAt),
    }),
    ...(closed !== undefined
      ? {
          closed: { ...closed, closedAt: parseIsoTimestamp(closed.closedAt) },
        }
      : {}),
    ...(updatedAt !== undefined
      ? { updatedAt: parseIsoTimestamp(updatedAt) }
      : {}),
  };
}

/**
 * The month's stored inputs, with its `closed` snapshot once it has closed, or
 * `null` if none have been entered. The server closes every month that has
 * ended first. The response also carries the outcome derived on the server;
 * /reconcile derives its own from these inputs, so only the inputs are kept.
 */
export async function getReconciliation(
  month: string,
  postedThrough: CalendarDay,
): Promise<Reconciliation | null> {
  return (await getReconciliationStatus(month, postedThrough)).reconciliation;
}

/** A month's stored inputs, and whether it has ended by the server's clock. */
export interface ReconciliationStatus {
  hasEnded: boolean;
  reconciliation: Reconciliation | null;
}

/**
 * Reads the month through the server, which closes every month that has
 * ended first, and says whether the month itself has ended by its clock. The
 * server works out the month's outcome with the transactions dated by
 * `postedThrough`, the browser's today (#1157), though only the inputs are
 * kept.
 */
export async function getReconciliationStatus(
  month: string,
  postedThrough: CalendarDay,
): Promise<ReconciliationStatus> {
  const query = new URLSearchParams({ postedThrough });
  const response = await fetchApi(
    `${reconciliationUrl(month)}?${query.toString()}`,
  );
  if (!response.ok) {
    throw new Error(
      `Reconciliation request failed: ${String(response.status)}`,
    );
  }
  const { hasEnded, reconciliation } = (await response.json()) as {
    hasEnded: boolean;
    reconciliation: ReconciliationJson | null;
  };
  return {
    hasEnded,
    reconciliation: reconciliation === null ? null : fromJson(reconciliation),
  };
}

/**
 * Writes the inputs named in `patch` to the month, `null` clearing one, and
 * returns the `updatedAt` stamped on it. With `keepalive`, the request
 * outlives the page, for a write flushed as it is closed. A write waits for
 * the month's earlier ones from any page, so the last made is the one stored
 * (`saveInOrder`). `storedAt` is asked once its turn comes: if it says when
 * the same inputs were already stored, nothing is sent. Throws
 * `MonthClosedError` if the month is closed.
 */
export async function patchReconciliation(
  month: string,
  patch: ReconciliationPatch,
  {
    keepalive = false,
    storedAt,
  }: { keepalive?: boolean; storedAt?: () => Date | undefined } = {},
): Promise<Date> {
  // A holding balance is also today's entry in its value history (#1080), and
  // a cash balance keeps the day it was entered (#1352), both dated by the
  // user's own calendar, not the server's: today, unless an edit made
  // earlier is only being sent now.
  const body: ReconciliationPatch =
    patch.accountBalances === undefined && patch.holdingBalances === undefined
      ? patch
      : { ...patch, valuesDate: patch.valuesDate ?? todayCalendarDay() };
  // No uid in the key: a change of user clears the order (`setSaveOrderUser`).
  return saveInOrder(
    `reconciliation/${month}`,
    async () => storedAt?.() ?? (await sendPatch(month, body, keepalive)),
    { outlivesPage: keepalive },
  );
}

async function sendPatch(
  month: string,
  body: ReconciliationPatch,
  keepalive: boolean,
): Promise<Date> {
  const response = await fetchApi(reconciliationUrl(month), {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    keepalive,
    method: "PATCH",
    // Later writes wait for this one, so it can't go unanswered for ever.
    signal: AbortSignal.timeout(PATCH_TIMEOUT_MS),
  });
  if (response.status === 409) {
    throw new MonthClosedError(month);
  }
  if (!response.ok) {
    throw new Error(`Reconciliation update failed: ${String(response.status)}`);
  }
  const { updatedAt } = (await response.json()) as { updatedAt: string };
  return parseIsoTimestamp(updatedAt);
}
