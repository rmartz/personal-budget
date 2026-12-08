"use client";

import { computeInvestmentsSummary } from "@/lib/reconciliation/investments-summary";

import { useAllLedgerTransactions } from "./use-all-ledger-transactions";
import { useInvestmentAccounts } from "./use-investment-accounts";
import { useLedgers } from "./use-ledgers";
import { useReconciliationPosture } from "./use-reconciliation-posture";

/**
 * Gathers the live inputs for the Investments page and runs them through the
 * reconciliation engine. Actual investment-account balances are not persisted
 * yet, so margin is unavailable and the recommendation is not margin-adjusted.
 */
export function useInvestmentsSummary(uid: string) {
  const { accounts, isLoading: accountsLoading } = useInvestmentAccounts(uid);
  const { posture, isLoading: postureLoading } = useReconciliationPosture(uid);
  const { ledgers, isLoading: ledgersLoading } = useLedgers(uid);
  const { transactions, isLoading: transactionsLoading } =
    useAllLedgerTransactions(uid);

  const now = new Date();
  const summary = computeInvestmentsSummary({
    accountBalances: undefined,
    accounts,
    ledgers,
    monthStart: new Date(now.getFullYear(), now.getMonth(), 1),
    posture,
    transactions,
  });

  return {
    accounts,
    isLoading:
      accountsLoading ||
      postureLoading ||
      ledgersLoading ||
      transactionsLoading,
    posture,
    summary,
  };
}
