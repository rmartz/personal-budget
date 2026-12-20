import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** What a budget shows: what is left to spend, and how it stands (#759). */
export interface BudgetFigures {
  /** Everything spent from the budget so far. */
  spentAmount: number;
  /** What is left to spend: its funding less what was spent, never below 0. */
  leftAmount: number;
  /**
   * What was spent beyond its funding and is still owed: later deposits
   * cover it at the budget's own priority. Neutral, never a warning.
   */
  spentAheadAmount: number;
  /** What it takes to refill it to its amount. */
  toRefillAmount: number;
  /** What is left as a whole percentage of its amount, 0 to 100. */
  leftPercent: number;
}

/**
 * What each budget has spent, keyed by its id: the ledger expenses that name
 * it. A budget's spending is never copied into its record's `purchases`, so
 * the expenses are the only record of it.
 */
export function budgetSpentAmounts(
  transactions: readonly Pick<
    BudgetLedgerTransaction,
    "amount" | "goalId" | "transferId" | "type"
  >[],
): Record<string, number> {
  const cents: Record<string, number> = {};
  for (const tx of transactions) {
    const link = goalLinkOf(tx);
    if (link?.kind !== "purchase") continue;
    cents[link.goalId] =
      (cents[link.goalId] ?? 0) + dollarsToWholeCents(tx.amount);
  }
  return Object.fromEntries(
    Object.entries(cents).map(([id, total]) => [id, total / 100]),
  );
}

/** A budget's figures, from its replayed funding and what it has spent. */
export function computeBudgetFigures(
  budget: Pick<FundedBudget, "fundedAmount" | "owedAmount" | "targetAmount">,
  spentAmount: number,
): BudgetFigures {
  const targetCents = dollarsToWholeCents(budget.targetAmount);
  const leftCents = Math.max(
    0,
    dollarsToWholeCents(budget.fundedAmount) - dollarsToWholeCents(spentAmount),
  );
  return {
    spentAmount,
    leftAmount: leftCents / 100,
    spentAheadAmount: budget.owedAmount,
    toRefillAmount: Math.max(0, targetCents - leftCents) / 100,
    leftPercent:
      targetCents <= 0
        ? 0
        : Math.min(100, Math.floor((leftCents * 100) / targetCents)),
  };
}

/**
 * Whether an expense on `date` can be spending from the budget: only on or
 * after the day it was created. Spending dated earlier would replay before
 * the budget took any funding, so it would start out owing.
 */
export function canSpendFromBudgetOn(
  budget: { createdAt?: CalendarDay },
  date: CalendarDay,
): boolean {
  return budget.createdAt === undefined || date >= budget.createdAt;
}

/**
 * The open budgets still refilling: below their amount, so they take a share
 * of each deposit, as goal ETAs must allow for.
 */
export function refillingBudgets<
  T extends Pick<
    FundedBudget,
    "closedAt" | "fundedAmount" | "id" | "owedAmount" | "targetAmount"
  >,
>(budgets: T[], transactions: Parameters<typeof budgetSpentAmounts>[0]): T[] {
  const spent = budgetSpentAmounts(transactions);
  return budgets.filter(
    (budget) =>
      budget.closedAt === undefined &&
      computeBudgetFigures(budget, spent[budget.id] ?? 0).toRefillAmount > 0,
  );
}
