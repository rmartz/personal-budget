"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import {
  calculateReconciliation,
  type ReconciliationOutcome,
} from "@/lib/reconciliation/reconciliation-result";
import { getLedgerMonthFigures } from "@/services/ledger-figures";

import { useInvestmentAccounts } from "./use-investment-accounts";
import { useReconciliationAccounts } from "./use-reconciliation-accounts";
import { useReconciliationExpenses } from "./use-reconciliation-expenses";
import { useReconciliationPosture } from "./use-reconciliation-posture";

/** Values the user enters on /reconcile for the month. */
export interface ReconciliationEntries {
  accountBalances: Record<string, number | undefined>;
  alreadyInvestedThisMonth: number;
  expenseAmounts: Record<string, number | undefined>;
  holdingBalances: Record<string, number | undefined>;
}

/**
 * Combines the user's accounts, expenses, investment holdings, posture and the
 * month's ledger figures with the values entered for the month, and runs the
 * reconciliation engine over them. The computation lives in the pure
 * `calculateReconciliation`, so a server path can run it too.
 */
export function useReconciliation(
  uid: string,
  month: string,
  entries: ReconciliationEntries,
) {
  const accountsQuery = useReconciliationAccounts(uid);
  const expensesQuery = useReconciliationExpenses(uid);
  const holdingsQuery = useInvestmentAccounts(uid);
  const postureQuery = useReconciliationPosture(uid);
  const figuresQuery = useQuery({
    queryKey: ["ledger-figures", uid, month],
    queryFn: () => getLedgerMonthFigures(month),
    enabled: uid.length > 0,
  });

  const accounts = accountsQuery.reconciliationAccounts;
  const expenses = expensesQuery.reconciliationExpenses;
  const holdings = holdingsQuery.accounts;
  const { posture } = postureQuery;
  const ledgers = figuresQuery.data;

  const outcome: ReconciliationOutcome = useMemo(
    () =>
      calculateReconciliation({
        ...entries,
        accounts,
        expenses,
        holdings,
        ledgers: ledgers ?? [],
        posture,
      }),
    [accounts, entries, expenses, holdings, ledgers, posture],
  );

  return {
    accounts,
    error:
      accountsQuery.error ??
      expensesQuery.error ??
      holdingsQuery.error ??
      postureQuery.error ??
      figuresQuery.error ??
      undefined,
    expenses,
    holdings,
    isLoading:
      accountsQuery.isLoading ||
      expensesQuery.isLoading ||
      holdingsQuery.isLoading ||
      postureQuery.isLoading ||
      figuresQuery.isLoading,
    outcome,
    posture,
  };
}
