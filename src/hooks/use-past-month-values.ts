"use client";

import { useMemo } from "react";

import { useStoredReconciliation } from "@/hooks/use-stored-reconciliation";
import { pastMonthValues } from "@/lib/reconciliation/past-month-values";
import { shiftReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";

/**
 * The month before `month`, as the hints /reconcile shows beside its inputs:
 * from its closed snapshot once it has closed, otherwise its stored inputs.
 */
export function usePastMonthValues(uid: string, month: string) {
  const { data } = useStoredReconciliation(
    uid,
    shiftReconciliationMonth(month, -1),
  );
  return useMemo(() => pastMonthValues(data), [data]);
}
