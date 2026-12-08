"use client";

import { useQuery } from "@tanstack/react-query";

import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import { getLedgerMonthFigures } from "@/services/ledger-figures";

const NO_FIGURES: LedgerMonthFigures[] = [];

/** Every ledger's figures for `month` (`YYYY-MM`), from `/api/ledger-figures`. */
export function useLedgerMonthFigures(uid: string, month: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["ledger-figures", uid, month],
    queryFn: () => getLedgerMonthFigures(month),
    enabled: uid.length > 0,
  });

  return { ledgerFigures: data ?? NO_FIGURES, isLoading, error };
}
