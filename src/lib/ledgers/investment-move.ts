import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import {
  balanceCents,
  calculateLedgerBalance,
} from "@/lib/reconciliation/ledger-balance";
import { toCents } from "@/lib/reconciliation/to-cents";

/** Which way an investment move (#1137) goes. */
export type InvestmentMoveDirection = "toCash" | "toInvestments";

/** An investment move as the user enters it. */
export interface NewInvestmentMove {
  /** How much moves, positive. */
  amount: number;
  date: CalendarDay;
  description: string;
  direction: InvestmentMoveDirection;
}

/**
 * The most that can move `direction` on `date`: what the source holds once
 * every transaction dated on or before it has settled. Cash that is overspent
 * has nothing to move.
 */
export function investmentMoveLimit(
  ledger: LedgerCashCaps,
  transactions: BudgetLedgerTransaction[],
  date: CalendarDay,
  direction: InvestmentMoveDirection,
): number {
  const { cashBalance, investmentBalance } = calculateLedgerBalance({
    ledger,
    transactions: transactions.filter((tx) => tx.date <= date),
  });
  return Math.max(
    0,
    balanceCents(direction === "toCash" ? investmentBalance : cashBalance),
  );
}

/** Why a move can't be saved, or undefined when it can. */
export type InvestmentMoveProblem = "notPositive" | "tooMuch";

export function investmentMoveProblem(
  amount: number,
  limit: number,
): InvestmentMoveProblem | undefined {
  const cents = toCents(amount);
  if (!(cents > 0)) return "notPositive";
  if (cents > limit) return "tooMuch";
  return undefined;
}

/**
 * The signed change a move makes to the invested balance, as it is stored
 * (`investedChange`): positive into investments, negative back to cash.
 */
export function investedChangeFor({
  amount,
  direction,
}: Pick<NewInvestmentMove, "amount" | "direction">): number {
  const cents = toCents(amount);
  return direction === "toInvestments" ? cents : -cents;
}
