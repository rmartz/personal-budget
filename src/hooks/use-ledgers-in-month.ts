"use client";

import { useQuery } from "@tanstack/react-query";

import { keepAcrossDays } from "@/hooks/keep-across-days";
import type { CalendarDay } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { LedgersInMonth } from "@/lib/reconciliation/ledgers-in-month";
import { getLedgerMonthFigures } from "@/services/ledger-figures";

const NO_PAYMENTS: LedgerBillPayment[] = [];

/**
 * A month's ledger figures and the Bill payments around it (#1291). While
 * `isPaused` nothing reads them again; what was missed is read after it.
 */
export function useLedgersInMonth(
  uid: string,
  month: string,
  postedThrough: CalendarDay,
  isPaused = false,
) {
  const queryKey = ["ledger-figures", uid, month, postedThrough];
  const { data, error, fetchStatus, isPending, isRefetchError } = useQuery({
    enabled: uid.length > 0 && !isPaused,
    placeholderData: keepAcrossDays<LedgersInMonth>(queryKey),
    queryFn: () => getLedgerMonthFigures(month, postedThrough),
    queryKey,
  });
  return {
    billPayments: data?.billPayments ?? NO_PAYMENTS,
    // A failed refetch keeps the last figures: see `refreshFailed`.
    error: isRefetchError ? null : error,
    // Not react-query's own `isLoading`, which is false while a first load
    // waits for the network and would make "not loaded" look like "no ledgers".
    isLoading: uid.length > 0 && isPending,
    isRefreshing: fetchStatus !== "idle",
    ledgers: data?.ledgers,
    refreshFailed: isRefetchError,
  };
}
