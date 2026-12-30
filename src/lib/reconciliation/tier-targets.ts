import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * An amount the targets count: a Bill's payment (`countedBills`), or a card's
 * balance (`cardExpenses`). Only a card's pending charges are kept in Reserve,
 * in the card's `reserveAccountId`.
 */
export interface TierExpense {
  amount: number;
  /**
   * Due before the month's own Bills (#1360), so in a month short of cash its
   * account gives it up last.
   */
  early?: true;
  id: string;
  inReserve?: true;
  name: string;
  payingAccountId?: string;
  reserveAccountId?: string;
}

export interface TierTargetInputs {
  accounts: ReconciliationAccount[];
  expenses: TierExpense[];
  /** What long-term cash must hold: see `calculateLongTermMinimum`. */
  longTermMinimum: number;
  totalCash: number;
}

export interface TierTargets {
  longTerm: number;
  reserve: number;
  shortTerm: number;
}

function sumFloats(
  accounts: ReconciliationAccount[],
  tier: ReconciliationAccountTier,
): number {
  return accounts
    .filter((a) => a.tier === tier)
    .reduce((sum, a) => sum + (a.targetFloat ?? 0), 0);
}

/**
 * The least long-term cash should hold: its accounts' optional floats plus the
 * ledgers' cash portions.
 */
export function calculateLongTermMinimum(
  accounts: ReconciliationAccount[],
  ledgerCash: number,
): number {
  return sumFloats(accounts, ReconciliationAccountTier.LongTerm) + ledgerCash;
}

/**
 * Calculates the target balance for each cash account tier:
 *  - Short-term: sum of ShortTerm account targetFloats + the Bill payments and card statements
 *  - Reserve: sum of Reserve account targetFloats + cards' pending charges
 *  - Long-term: totalCash − shortTerm − reserve (the remainder), but never less
 *    than its minimum. `calculateCashGap` gives any shortfall.
 */
export function calculateTierTargets({
  accounts,
  expenses,
  longTermMinimum,
  totalCash,
}: TierTargetInputs): TierTargets {
  const shortTermFloat = sumFloats(
    accounts,
    ReconciliationAccountTier.ShortTerm,
  );

  const reserveFloat = sumFloats(accounts, ReconciliationAccountTier.Reserve);

  const statementBillsTotal = expenses
    .filter((e) => e.inReserve !== true)
    .reduce((sum, e) => sum + e.amount, 0);

  const runningBillsTotal = expenses
    .filter((e) => e.inReserve === true)
    .reduce((sum, e) => sum + e.amount, 0);

  const shortTerm = shortTermFloat + statementBillsTotal;
  const reserve = reserveFloat + runningBillsTotal;
  const longTerm = Math.max(totalCash - shortTerm - reserve, longTermMinimum);

  return { longTerm, reserve, shortTerm };
}
