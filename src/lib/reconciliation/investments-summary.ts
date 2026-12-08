import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { Ledger } from "@/lib/types";

import { distributeInvestmentAllocation } from "./allocation-distribution";
import {
  type AccountSnapshot,
  calculateInvestmentMargin,
} from "./investment-margin";
import { calculateLedgerBalance } from "./ledger-balance";
import { calculateMonthlyInvestmentTarget } from "./monthly-investment-target";
import { applyPostureAdjustment } from "./posture-recommendation";

export interface InvestmentsSummaryInput {
  /** Actual investment-account balances, when known. Enables margin. */
  accountBalances: AccountSnapshot[] | undefined;
  accounts: InvestmentAccount[];
  ledgers: Pick<Ledger, "cashCap" | "id" | "name">[];
  /** First instant of the month being summarized (local time). */
  monthStart: Date;
  posture: Posture;
  transactions: BudgetLedgerTransaction[];
}

export interface LedgerInvestmentRow {
  cashBalance: number;
  investmentBalance: number;
  ledgerId: string;
  ledgerName: string;
  netBuySell: number;
}

export interface HoldingSplitRow {
  accountId: string;
  accountName: string;
  amount: number;
}

export interface InvestmentsSummary {
  buysTotal: number;
  holdingSplit: HoldingSplitRow[];
  ledgerRows: LedgerInvestmentRow[];
  /** Actual minus theoretical invested; undefined without account balances. */
  margin: number | undefined;
  /** This month's net buy (positive) or sell (negative), posture-adjusted. */
  recommendedAmount: number;
  sellsTotal: number;
  totalInvested: number;
}

function summarizeLedger(
  ledger: Pick<Ledger, "cashCap" | "id" | "name">,
  transactions: BudgetLedgerTransaction[],
  monthStart: Date,
): LedgerInvestmentRow {
  const before = transactions.filter((tx) => tx.date < monthStart);
  const during = transactions.filter((tx) => tx.date >= monthStart);
  const start = calculateLedgerBalance({
    cashCap: ledger.cashCap,
    transactions: before,
  });
  const end = calculateLedgerBalance({
    cashCap: ledger.cashCap,
    startingCashBalance: start.cashBalance,
    startingInvestmentBalance: start.investmentBalance,
    transactions: during,
  });
  const { netInvestmentTarget } = calculateMonthlyInvestmentTarget({
    cashCap: ledger.cashCap,
    startingCashBalance: start.cashBalance,
    startingInvestmentBalance: start.investmentBalance,
    transactions: during,
  });
  return {
    cashBalance: end.cashBalance,
    investmentBalance: end.investmentBalance,
    ledgerId: ledger.id,
    ledgerName: ledger.name,
    netBuySell: netInvestmentTarget,
  };
}

/**
 * Composes the reconciliation engine into the figures shown on the
 * Investments page: per-ledger cash/investment portions and this month's net
 * buy/sell, the aggregate buys and sells, the posture-adjusted recommendation,
 * and how a buy recommendation splits across investment accounts.
 *
 * The split weights accounts by their gap below target. Shares are
 * scale-invariant, so each account's stored `currentPercent` stands in for its
 * balance. A sell recommendation has no split.
 */
export function computeInvestmentsSummary({
  accountBalances,
  accounts,
  ledgers,
  monthStart,
  posture,
  transactions,
}: InvestmentsSummaryInput): InvestmentsSummary {
  const ledgerRows = ledgers.map((ledger) =>
    summarizeLedger(
      ledger,
      transactions.filter((tx) => tx.ledgerId === ledger.id),
      monthStart,
    ),
  );

  const totalInvested = ledgerRows.reduce(
    (sum, row) => sum + row.investmentBalance,
    0,
  );
  const buysTotal = ledgerRows.reduce(
    (sum, row) => (row.netBuySell > 0 ? sum + row.netBuySell : sum),
    0,
  );
  const sellsTotal = ledgerRows.reduce(
    (sum, row) => (row.netBuySell < 0 ? sum - row.netBuySell : sum),
    0,
  );

  const margin =
    accountBalances === undefined
      ? undefined
      : calculateInvestmentMargin({
          accountSnapshots: accountBalances,
          ledgerInvestmentPortions: ledgerRows.map((row) => ({
            investmentBalance: row.investmentBalance,
            ledgerId: row.ledgerId,
          })),
        }).margin;

  const recommendedAmount = applyPostureAdjustment({
    baseRecommendation: buysTotal - sellsTotal,
    margin: margin ?? 0,
    posture,
  });

  const accountNames = new Map(accounts.map((a) => [a.id, a.name]));
  const holdingSplit =
    recommendedAmount > 0
      ? distributeInvestmentAllocation(
          accounts.map((account) => ({
            accountId: account.id,
            currentBalance: account.currentPercent,
            targetPercent: account.targetPercent,
          })),
          recommendedAmount,
        ).map(({ accountId, allocatedAmount }) => ({
          accountId,
          accountName: accountNames.get(accountId) ?? accountId,
          amount: allocatedAmount,
        }))
      : [];

  return {
    buysTotal,
    holdingSplit,
    ledgerRows,
    margin,
    recommendedAmount,
    sellsTotal,
    totalInvested,
  };
}
