"use client";

import { computeInvestmentsSummary } from "@/lib/reconciliation/investments-summary";

import { useInvestmentAccounts } from "./use-investment-accounts";
import { useLedgerMonthFigures } from "./use-ledger-month-figures";
import { useReconciliationPosture } from "./use-reconciliation-posture";

function currentMonth(): string {
  const now = new Date();
  return `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Gathers the Investments page's inputs and runs them through the
 * reconciliation engine. Actual investment-account balances come from monthly
 * reconciliation snapshots, which are not persisted yet, so margin and the
 * holding split stay unavailable until they are.
 */
export function useInvestmentsSummary(uid: string) {
  const accountsResult = useInvestmentAccounts(uid);
  const postureResult = useReconciliationPosture(uid);
  const figuresResult = useLedgerMonthFigures(uid, currentMonth());

  const summary = computeInvestmentsSummary({
    accountBalances: undefined,
    accounts: accountsResult.accounts,
    ledgerFigures: figuresResult.ledgerFigures,
    posture: postureResult.posture,
  });

  return {
    accounts: accountsResult.accounts,
    error:
      accountsResult.error ??
      postureResult.error ??
      figuresResult.error ??
      undefined,
    isLoading:
      accountsResult.isLoading ||
      postureResult.isLoading ||
      figuresResult.isLoading,
    ledgerFigures: figuresResult.ledgerFigures,
    posture: postureResult.posture,
    summary,
  };
}
