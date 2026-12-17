"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { hasIsoMonthEndedEverywhere, shiftIsoMonth } from "@/lib/dates";
import { currentReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import { getReconciliation } from "@/services/reconciliations";

/**
 * The latest month that has ended in every timezone. The local month can run
 * ahead of or behind that edge, so it is last month or the one before.
 */
function latestEndedMonth(now: Date): string {
  const lastMonth = shiftIsoMonth(currentReconciliationMonth(now), -1);
  return hasIsoMonthEndedEverywhere(lastMonth, now)
    ? lastMonth
    : shiftIsoMonth(lastMonth, -1);
}

const CLOCK_CHECK_MS = 60 * 60 * 1000;

/**
 * Asks the server to close every month that has ended, which it does on any
 * read of a month. Pages edit the setup by writing to the database directly,
 * so the app shell reads once through the server before anything else is
 * edited, and again once another month has ended. It checks the clock hourly
 * so a tab left open across a month's end still closes it.
 */
export function useCloseEndedMonthsOnLoad(uid: string) {
  const [endedMonth, setEndedMonth] = useState(() =>
    latestEndedMonth(new Date()),
  );
  useEffect(() => {
    const timer = setInterval(() => {
      setEndedMonth(latestEndedMonth(new Date()));
    }, CLOCK_CHECK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  useQuery({
    enabled: uid.length > 0,
    queryFn: () => getReconciliation(currentReconciliationMonth()),
    queryKey: ["close-ended-months", uid, endedMonth],
    staleTime: Infinity,
  });
}

/**
 * Reads `pendingMonth` through the server: a month /reconcile shows as ended
 * whose `closed` snapshot hasn't arrived yet. The read closes it, and the
 * snapshot then arrives through the live subscription. If the server read it
 * back without one (its clock says the month hasn't ended), it is `stillOpen`.
 */
export function useCloseEndedMonths(
  uid: string,
  pendingMonth: string | undefined,
) {
  const query = useQuery({
    enabled: uid.length > 0 && pendingMonth !== undefined,
    queryFn: () =>
      pendingMonth === undefined ? null : getReconciliation(pendingMonth),
    queryKey: ["close-pending-month", uid, pendingMonth],
    staleTime: Infinity,
  });
  return {
    error: query.error ?? undefined,
    stillOpen:
      pendingMonth !== undefined &&
      query.isSuccess &&
      query.data?.closed === undefined,
  };
}
