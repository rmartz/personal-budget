"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { keepAcrossDays } from "@/hooks/keep-across-days";
import { withBillAmounts } from "@/hooks/use-bill-amount-edits";
import type { CalendarDay } from "@/lib/dates";
import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { LedgersInMonth } from "@/lib/reconciliation/ledgers-in-month";
import { getLedgerMonthFigures } from "@/services/ledger-figures";

const NO_PAYMENTS: LedgerBillPayment[] = [];

/**
 * A month's ledger figures and the Bill payments around it (#1291), with the
 * payment amounts entered and not stored yet (`billAmounts`) laid over them.
 */
export function useLedgersInMonth(
  uid: string,
  month: string,
  postedThrough: CalendarDay,
  billAmounts: Record<string, number | undefined>,
) {
  const queryKey = ["ledger-figures", uid, month, postedThrough];
  const { data, error, fetchStatus, isPending, isRefetchError } = useQuery({
    enabled: uid.length > 0,
    placeholderData: keepAcrossDays<LedgersInMonth>(queryKey),
    queryFn: () => getLedgerMonthFigures(month, postedThrough),
    queryKey,
  });
  const stored = data?.billPayments ?? NO_PAYMENTS;
  const isEditing = Object.keys(billAmounts).length > 0;
  const [held, setHeld] = useState<ReadonlyMap<string, number>>();
  // Set while rendering, so no render shows an edit without it.
  if (isEditing && held === undefined) {
    setHeld(new Map(stored.map(({ amount, id }) => [id, amount])));
  } else if (!isEditing && held !== undefined) {
    setHeld(undefined);
  }
  const billPayments = useMemo(
    () => withBillAmounts(stored, billAmounts, held),
    [billAmounts, held, stored],
  );
  return {
    billPayments,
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
