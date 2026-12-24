import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";

/**
 * One day of a goal's funding history, and where it came from:
 * - `earmark`: a deposit for this goal, named by `description`.
 * - `moved`: its funding arriving with it from another ledger.
 * - `opening`: what it was already saved when it was created.
 * - `returned`: funding it gave back to the ledger.
 * - `share`: its share of the ledger's deposits.
 */
export interface GoalFundingEntry {
  amount: number;
  date: CalendarDay;
  description?: string;
  kind: "earmark" | "moved" | "opening" | "returned" | "share";
}

/**
 * A goal's funding history from its ledger's replay (`history`), newest
 * first, each day named by the deposit for the goal that day, the goal's
 * move or its opening amount when there is one. A day can mix sources: it
 * takes the first that applies.
 */
export function goalFundingEntries(
  goal: Pick<FundedGoal, "createdAt" | "id" | "openingAmount">,
  history: readonly GoalInflow[],
  transactions: readonly BudgetLedgerTransaction[],
): GoalFundingEntry[] {
  const linkedOn = (date: CalendarDay, kind: "earmark" | "transferIn") =>
    transactions.find((tx) => {
      const link = goalLinkOf(tx);
      return tx.date === date && link?.kind === kind && link.goalId === goal.id;
    });

  return [...history].reverse().map(({ amount, date }): GoalFundingEntry => {
    if (amount < 0) return { amount, date, kind: "returned" };
    const earmark = linkedOn(date, "earmark");
    if (earmark !== undefined) {
      return {
        amount,
        date,
        description: earmark.description,
        kind: "earmark",
      };
    }
    if (linkedOn(date, "transferIn") !== undefined) {
      return { amount, date, kind: "moved" };
    }
    return goal.openingAmount !== undefined && date === goal.createdAt
      ? { amount, date, kind: "opening" }
      : { amount, date, kind: "share" };
  });
}
