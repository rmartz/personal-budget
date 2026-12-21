import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type FundedBudget,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What a budget shows (#759): what it can spend now, and what it is
 * collecting for next month.
 */
export interface BudgetFigures {
  /** Everything spent from the budget so far. */
  spentAmount: number;
  /**
   * What it can spend now: what carried into this month, less this month's
   * spending. Below zero once it has spent more than that.
   */
  availableAmount: number;
  /**
   * What it has collected this month, and in any later month a deposit was
   * dated ahead into: spendable from the 1st of the next.
   */
  collectingAmount: number;
  /**
   * What it spent beyond what was available, 0 if none: next month starts
   * at what it collects this month less this. Neutral, never a warning.
   */
  spentAheadAmount: number;
  /**
   * What it holds, available and collected, as a whole percentage of its
   * cap, 0 to 100.
   */
  heldPercent: number;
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

/**
 * A budget's figures in `month` (`YYYY-MM`, the current month), from its
 * replayed funding and what it has spent.
 */
export function computeBudgetFigures(
  budget: Pick<FundedBudget, "collected" | "fundedAmount" | "targetAmount">,
  spentAmount: number,
  month: string,
): BudgetFigures {
  const capCents = dollarsToWholeCents(budget.targetAmount);
  const heldCents =
    dollarsToWholeCents(budget.fundedAmount) - dollarsToWholeCents(spentAmount);
  // What it collected this month, or in a later one through a deposit dated
  // ahead, isn't spendable yet.
  const collectingCents = (budget.collected ?? [])
    .filter((collection) => collection.month >= month)
    .reduce(
      (sum, collection) => sum + dollarsToWholeCents(collection.amount),
      0,
    );
  const availableCents = heldCents - collectingCents;
  return {
    spentAmount,
    availableAmount: availableCents / 100,
    collectingAmount: collectingCents / 100,
    spentAheadAmount: Math.max(0, -availableCents) / 100,
    heldPercent:
      capCents <= 0
        ? 0
        : Math.max(0, Math.min(100, Math.floor((heldCents * 100) / capCents))),
  };
}

/**
 * What the open budgets will take each month of the deposits the goals would
 * otherwise share (#759): each its monthly amount, at most its room below
 * its target, and a budget with no monthly amount all its room. Goal ETAs
 * take this off the deposit rate, so a budget lowers them from the start
 * rather than only as its collections enter the rate's history.
 */
export function budgetsMonthlyDraw(
  budgets: readonly Pick<
    FundedBudget,
    "closedAt" | "fundedAmount" | "id" | "monthlyAmount" | "targetAmount"
  >[],
  spentAmounts: Record<string, number>,
): number {
  const cents = budgets
    .filter((budget) => isGoalOpen(budget))
    .reduce((sum, budget) => {
      const heldCents =
        dollarsToWholeCents(budget.fundedAmount) -
        dollarsToWholeCents(spentAmounts[budget.id] ?? 0);
      const roomCents = Math.max(
        0,
        dollarsToWholeCents(budget.targetAmount) - heldCents,
      );
      const monthlyCents =
        budget.monthlyAmount === undefined
          ? roomCents
          : dollarsToWholeCents(budget.monthlyAmount);
      return sum + Math.min(monthlyCents, roomCents);
    }, 0);
  return cents / 100;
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
