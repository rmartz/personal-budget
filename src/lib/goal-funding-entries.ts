import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalInflow } from "@/lib/goal-ledger-funding-result";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";

/**
 * One day of a goal's funding history, and where it came from:
 * - `earmark`: a deposit for this goal, named by `description`.
 * - `ledger`: money the ledger freed that day, such as another goal's
 *   funding coming back when it closes.
 * - `moved`: its funding arriving with it from another ledger.
 * - `opening`: what it was already saved when it was created.
 * - `returned`: funding it gave back to the ledger.
 * - `share`: its share of the ledger's deposits.
 */
export interface GoalFundingEntry {
  amount: number;
  date: CalendarDay;
  description?: string;
  kind: "earmark" | "ledger" | "moved" | "opening" | "returned" | "share";
}

/**
 * A goal's funding history from its ledger's replay (`history`), newest
 * first. The replay gives only each day's net change, so a day the goal
 * gained is named from that day's transactions: its move, each deposit for
 * it and, on the day it was created, its opening amount, each up to what the
 * day gave it. The rest is its share of the ledger's deposits on a day with
 * another deposit, and otherwise money the ledger freed. A day it lost gave
 * funding back to the ledger.
 */
export function goalFundingEntries(
  goal: Pick<FundedGoal, "createdAt" | "id" | "openingAmount">,
  history: readonly GoalInflow[],
  transactions: readonly BudgetLedgerTransaction[],
): GoalFundingEntry[] {
  // Grouped once, so each history day reads only its own transactions.
  const byDay = new Map<CalendarDay, BudgetLedgerTransaction[]>();
  for (const tx of transactions) {
    byDay.set(tx.date, [...(byDay.get(tx.date) ?? []), tx]);
  }
  const onDay = (date: CalendarDay) => byDay.get(date) ?? [];
  const linkedTo = (tx: BudgetLedgerTransaction) => {
    const link = goalLinkOf(tx);
    return link?.goalId === goal.id ? link.kind : undefined;
  };

  return [...history].reverse().flatMap(({ amount, date }) => {
    if (amount < 0) return [{ amount, date, kind: "returned" as const }];
    const day = onDay(date);
    let rest = Math.round(amount * 100);
    const named: GoalFundingEntry[] = [];
    for (const tx of day) {
      const link = linkedTo(tx);
      if (link !== "earmark" && link !== "transferIn") continue;
      const cents = Math.min(rest, Math.round(tx.amount * 100));
      if (cents <= 0) continue;
      named.push(
        link === "earmark"
          ? {
              amount: cents / 100,
              date,
              description: tx.description,
              kind: "earmark",
            }
          : { amount: cents / 100, date, kind: "moved" },
      );
      rest -= cents;
    }
    if (
      rest > 0 &&
      goal.openingAmount !== undefined &&
      date === goal.createdAt
    ) {
      const cents = Math.min(rest, Math.round(goal.openingAmount * 100));
      if (cents > 0) {
        named.push({ amount: cents / 100, date, kind: "opening" });
        rest -= cents;
      }
    }
    if (rest <= 0) return named;
    // A deposit for another goal counts: what that goal can't take is shared.
    const hasSharedDeposit = day.some(
      (tx) =>
        tx.type === BudgetLedgerTransactionType.Deposit &&
        tx.transferId === undefined &&
        linkedTo(tx) === undefined,
    );
    const kind = hasSharedDeposit ? ("share" as const) : ("ledger" as const);
    return [...named, { amount: rest / 100, date, kind }];
  });
}
