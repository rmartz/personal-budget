import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export interface SpendOutcomeInput {
  /** What is being spent; zero or less spends nothing. */
  amount: number;
  /** The Ledger's cash now. Below zero, it has none to spend. */
  cashBalance: number;
  /** The Ledger's invested share now. Below zero, it has none to spend. */
  investmentBalance: number;
  /**
   * What the Budget it is spent from has available now (negative once it is
   * already over), or undefined when it is spent from no Budget.
   */
  budgetAvailable?: number;
}

export interface SpendOutcome {
  /**
   * How far below zero the Ledger's cash ends, when the spend takes it there
   * or further; zero when its cash and invested share cover the spend.
   */
  belowZero: number;
  /** How much of the spend comes out of the Ledger's invested share. */
  fromInvested: number;
  /** How far over its Budget the spend takes it, counting any overspend. */
  budgetOver: number;
}

/**
 * What a spend does before it is saved (#1217): it is spent from cash, then
 * from the invested share, and only past both takes the Ledger below zero,
 * as the balance replay settles it (`settleLedgerDay`). A Budget goes over by
 * what the spend takes past what it has available. Worked in whole cents.
 */
export function spendOutcome({
  amount,
  cashBalance,
  investmentBalance,
  budgetAvailable,
}: SpendOutcomeInput): SpendOutcome {
  const spent = Math.max(0, dollarsToWholeCents(amount) || 0);
  const cash = dollarsToWholeCents(cashBalance);
  const invested = Math.max(0, dollarsToWholeCents(investmentBalance));
  const fromCash = Math.min(spent, Math.max(0, cash));
  const fromInvested = Math.min(invested, spent - fromCash);
  const overspent = spent - fromCash - fromInvested;
  const over =
    budgetAvailable === undefined || spent === 0
      ? 0
      : Math.max(0, spent - dollarsToWholeCents(budgetAvailable));
  return {
    belowZero: overspent > 0 ? (fromCash + overspent - cash) / 100 : 0,
    budgetOver: over / 100,
    fromInvested: fromInvested / 100,
  };
}

/** Whether a spend does anything a form should say before it is saved. */
export function spendNeedsNote({
  belowZero,
  budgetOver,
  fromInvested,
}: SpendOutcome): boolean {
  return belowZero > 0 || budgetOver > 0 || fromInvested > 0;
}
