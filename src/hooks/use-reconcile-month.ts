"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import {
  RECONCILE_MONTH_PARAM,
  reconcileHref,
} from "@/components/reconcile/reconcile-href";
import { isIsoMonth } from "@/lib/dates";
import {
  currentReconciliationMonth,
  latestReconciliationMonth,
} from "@/lib/reconciliation/reconciliation-month";

/**
 * The month open on /reconcile, kept in its URL (`reconcileHref`) so other
 * pages can link to a month and a reload stays on it. Without a month the page
 * can open, such as one too far ahead, it is the month the page was opened in.
 */
export function useReconcileMonth() {
  const param = useSearchParams().get(RECONCILE_MONTH_PARAM);
  // Read once, so midnight on the 1st can't change the month mid-entry.
  const [openedIn] = useState(currentReconciliationMonth);
  // `YYYY-MM` months sort as strings.
  const canOpen =
    param !== null && isIsoMonth(param) && param <= latestReconciliationMonth();
  return {
    month: canOpen ? param : openedIn,
    /** Replaces the URL, so stepping through months adds nothing to history. */
    setMonth: (month: string) => {
      window.history.replaceState(null, "", reconcileHref(month));
    },
  };
}
