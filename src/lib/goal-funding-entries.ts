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
 * first. A day the goal gained is named by its source: each deposit for the
 * goal that day, up to what the day gave it, with the rest as its share of
 * the ledger's deposits; else its move or its opening amount when there is
 * one. A day it lost gave funding back to the ledger.
 */
export function goalFundingEntries(
  goal: Pick<FundedGoal, "createdAt" | "id" | "openingAmount">,
  history: readonly GoalInflow[],
  transactions: readonly BudgetLedgerTransaction[],
): GoalFundingEntry[] {
  const linkedOn = (date: CalendarDay, kind: "earmark" | "transferIn") =>
    transactions.filter((tx) => {
      const link = goalLinkOf(tx);
      return tx.date === date && link?.kind === kind && link.goalId === goal.id;
    });

  return [...history].reverse().flatMap(({ amount, date }) => {
    if (amount < 0) return [{ amount, date, kind: "returned" as const }];
    if (linkedOn(date, "transferIn").length > 0) {
      return [{ amount, date, kind: "moved" as const }];
    }
    let rest = Math.round(amount * 100);
    const earmarks: GoalFundingEntry[] = [];
    for (const { amount: given, description } of linkedOn(date, "earmark")) {
      const cents = Math.min(rest, Math.round(given * 100));
      if (cents <= 0) break;
      earmarks.push({
        amount: cents / 100,
        date,
        description,
        kind: "earmark",
      });
      rest -= cents;
    }
    if (rest <= 0) return earmarks;
    const kind =
      earmarks.length === 0 &&
      goal.openingAmount !== undefined &&
      date === goal.createdAt
        ? ("opening" as const)
        : ("share" as const);
    return [...earmarks, { amount: rest / 100, date, kind }];
  });
}
