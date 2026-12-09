import type { Posture } from "@/lib/firebase/schema/investments";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";

import {
  type AllocationResult,
  distributeInvestmentAllocation,
} from "./allocation-distribution";
import { CASH_TIERS } from "./cash-tiers";
import {
  checkDataCompleteness,
  type DataCompletenessResult,
} from "./data-completeness";
import { calculateInvestmentMargin } from "./investment-margin";
import { calculateAdjustedInvestmentRecommendation } from "./investment-recommendation";
import { applyPostureAdjustment } from "./posture-recommendation";
import { calculateTierTargets, type TierTargets } from "./tier-targets";
import {
  calculateTierTransfers,
  type TierCurrentBalances,
  type TierTransfer,
} from "./tier-transfers";

/** One ledger's figures for the month, balances as of the month's end. */
export interface ReconciliationLedgerFigures {
  cashBalance: number;
  investmentBalance: number;
  ledgerId: string;
  /** Net change of the investment portion during the month (+ buy). */
  monthlyInvestmentTarget: number;
}

/** An investment holding and its target share of the portfolio. */
export interface ReconciliationHolding {
  id: string;
  targetPercent: number;
}

export interface ReconciliationInputs {
  /** Entered balances of the cash accounts, keyed by account id. */
  accountBalances: Record<string, number | undefined>;
  /** Accounts outside the cash tiers are ignored. */
  accounts: ReconciliationAccount[];
  /** Contributions already made to investment holdings this month. */
  alreadyInvestedThisMonth: number;
  expenseAmounts: Record<string, number | undefined>;
  expenses: ReconciliationExpense[];
  /** Entered actual balances of the holdings, keyed by holding id. */
  holdingBalances: Record<string, number | undefined>;
  holdings: ReconciliationHolding[];
  ledgers: ReconciliationLedgerFigures[];
  posture: Posture;
}

export interface ReconciliationResult {
  /** Entered balances summed per cash tier. */
  cashBalances: TierCurrentBalances;
  /** Sum of every ledger's investment target for the month. */
  grossInvestmentTarget: number;
  /** How a recommended buy splits across holdings (empty for a sell). */
  holdingAllocations: AllocationResult[];
  /** Actual holdings balance minus the ledgers' theoretical portions. */
  investmentMargin: number;
  /** Ledger cash portions at the month's end, earmarked in long-term cash. */
  ledgerCash: number;
  /** Still to invest this month (+ buy) or to sell (−), after posture. */
  recommendedInvestment: number;
  tierTargets: TierTargets;
  tierTransfers: TierTransfer[];
  /** Long-term cash left after ledger earmarks (negative is a shortfall). */
  unallocatedCash: number;
}

export interface ReconciliationOutcome {
  completeness: DataCompletenessResult;
  missingHoldingIds: string[];
  /**
   * Present only when there is at least one cash account and every balance
   * and expense amount is entered.
   */
  result: ReconciliationResult | undefined;
}

function sumTier(
  accounts: ReconciliationAccount[],
  accountBalances: Record<string, number | undefined>,
  tier: ReconciliationAccountTier,
): number {
  return accounts
    .filter((a) => a.tier === tier)
    .reduce((sum, a) => sum + (accountBalances[a.id] ?? 0), 0);
}

/**
 * Runs a month's reconciliation from the entered balances and amounts.
 *
 * The investment margin compares the holdings' actual balances, less this
 * month's contributions, with the ledgers' investment portions at the month's
 * start (month-end portion minus the month's target), so it reflects market
 * movement rather than this month's activity. The ledgers' investment target
 * is adjusted for posture and for contributions already made. Contributions
 * only reduce a buy, never deepen a sell: like
 * `calculateAdjustedInvestmentRecommendation`, money already invested is not
 * treated as a signal to withdraw. A recommended buy leaves cash (a sell adds
 * to it) before the remaining cash is split into tier targets.
 */
export function calculateReconciliation(
  inputs: ReconciliationInputs,
): ReconciliationOutcome {
  const accounts = inputs.accounts.filter((a) => CASH_TIERS.has(a.tier));
  const { accountBalances, alreadyInvestedThisMonth, holdingBalances } = inputs;
  const completeness = checkDataCompleteness({
    accountBalances,
    accounts,
    expenseAmounts: inputs.expenseAmounts,
    expenses: inputs.expenses,
  });
  const missingHoldingIds = inputs.holdings
    .filter((h) => holdingBalances[h.id] === undefined)
    .map((h) => h.id);
  if (
    accounts.length === 0 ||
    !completeness.isComplete ||
    missingHoldingIds.length > 0
  ) {
    return { completeness, missingHoldingIds, result: undefined };
  }

  const grossInvestmentTarget = inputs.ledgers.reduce(
    (sum, l) => sum + l.monthlyInvestmentTarget,
    0,
  );
  const { margin } = calculateInvestmentMargin({
    accountSnapshots: inputs.holdings.map((h) => ({
      accountId: h.id,
      balance: holdingBalances[h.id] ?? 0,
    })),
    ledgerInvestmentPortions: inputs.ledgers.map((l) => ({
      investmentBalance: l.investmentBalance - l.monthlyInvestmentTarget,
      ledgerId: l.ledgerId,
    })),
  });
  const investmentMargin = margin - alreadyInvestedThisMonth;

  const postureAdjusted = applyPostureAdjustment({
    baseRecommendation: grossInvestmentTarget,
    margin: investmentMargin,
    posture: inputs.posture,
  });
  const recommendedInvestment =
    postureAdjusted > 0
      ? calculateAdjustedInvestmentRecommendation({
          alreadyInvestedThisMonth,
          grossRecommendation: postureAdjusted,
        })
      : postureAdjusted;

  const cashBalances: TierCurrentBalances = {
    longTerm: sumTier(
      accounts,
      accountBalances,
      ReconciliationAccountTier.LongTerm,
    ),
    reserve: sumTier(
      accounts,
      accountBalances,
      ReconciliationAccountTier.Reserve,
    ),
    shortTerm: sumTier(
      accounts,
      accountBalances,
      ReconciliationAccountTier.ShortTerm,
    ),
  };
  const totalCash =
    cashBalances.longTerm + cashBalances.reserve + cashBalances.shortTerm;
  const tierTargets = calculateTierTargets({
    accounts,
    expenseAmounts: inputs.expenseAmounts,
    expenses: inputs.expenses,
    totalCash: totalCash - recommendedInvestment,
  });
  const ledgerCash = inputs.ledgers.reduce((sum, l) => sum + l.cashBalance, 0);

  return {
    completeness,
    missingHoldingIds,
    result: {
      cashBalances,
      grossInvestmentTarget,
      holdingAllocations:
        recommendedInvestment > 0
          ? distributeInvestmentAllocation(
              inputs.holdings.map((h) => ({
                accountId: h.id,
                currentBalance: holdingBalances[h.id] ?? 0,
                targetPercent: h.targetPercent,
              })),
              recommendedInvestment,
            )
          : [],
      investmentMargin,
      ledgerCash,
      recommendedInvestment,
      tierTargets,
      tierTransfers: calculateTierTransfers({
        currentBalances: cashBalances,
        targets: tierTargets,
      }),
      unallocatedCash: tierTargets.longTerm - ledgerCash,
    },
  };
}
