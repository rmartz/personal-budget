import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";

import type { LedgerMonthFigures } from "./ledger-month-figures";
import type { ReconciliationResult } from "./reconciliation-types";
import { toCents } from "./to-cents";

/** A month's saved result, and whether today's setup would change it. */
export interface SavedMonthResult {
  changedSinceSave: boolean;
  result: ReconciliationResult;
}

export interface InvestmentsSummaryInput {
  accounts: InvestmentAccount[];
  ledgerFigures: LedgerMonthFigures[];
  /** Undefined until the month is saved with a complete result. */
  saved: SavedMonthResult | undefined;
}

export interface HoldingSplitRow {
  accountId: string;
  accountName: string;
  amount: number;
}

/** What the month's saved reconciliation recommends. */
export interface SavedRecommendation {
  /**
   * Today's accounts, holdings, ledgers, posture or calculation would give a
   * different result from the saved one shown here.
   */
  changedSinceSave: boolean;
  /** How the buy splits across holdings; empty when the month is not a buy. */
  holdingSplit: HoldingSplitRow[];
  margin: number;
  /** Still to buy (positive) or to sell (negative). */
  recommendedAmount: number;
}

export interface InvestmentsSummary {
  buysTotal: number;
  /** Undefined until the month is saved with a complete result. */
  recommendation: SavedRecommendation | undefined;
  sellsTotal: number;
  totalInvested: number;
}

/** The Investments page's inputs and the summary computed from them. */
export interface InvestmentsSummaryData {
  accounts: InvestmentAccount[];
  ledgerFigures: LedgerMonthFigures[];
  posture: Posture;
  summary: InvestmentsSummary;
}

/**
 * The Investments page's figures: the ledgers' aggregate buys and sells, and
 * the recommendation saved on Reconcile. The trade depends on cash, holdings'
 * balances and money already invested, so it is never worked out here: until
 * the month is saved, it isn't known.
 */
export function computeInvestmentsSummary({
  accounts,
  ledgerFigures,
  saved,
}: InvestmentsSummaryInput): InvestmentsSummary {
  const sum = (values: number[]) =>
    toCents(values.reduce((total, value) => total + value, 0));
  const targets = ledgerFigures.map((f) => f.monthlyInvestmentTarget);
  const nameById = new Map(accounts.map((a) => [a.id, a.name]));

  return {
    buysTotal: sum(targets.filter((t) => t > 0)),
    recommendation: saved && {
      changedSinceSave: saved.changedSinceSave,
      holdingSplit: saved.result.holdingAllocations.map(
        ({ accountId, allocatedAmount }) => ({
          accountId,
          accountName: nameById.get(accountId) ?? accountId,
          amount: toCents(allocatedAmount),
        }),
      ),
      margin: toCents(saved.result.investmentMargin),
      recommendedAmount: toCents(saved.result.recommendedInvestment),
    },
    sellsTotal: sum(targets.filter((t) => t < 0).map((t) => -t)),
    totalInvested: sum(ledgerFigures.map((f) => f.investmentBalance)),
  };
}
