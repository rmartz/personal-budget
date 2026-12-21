import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  isOneOffDeposit,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  goalArrivingWith,
  goalEarmarkedOn,
  goalHolding,
} from "@/lib/goal-ledger-holders";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { groupLedgerDays } from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export interface LedgerEventDay {
  date: CalendarDay;
  /**
   * Deposits less expenses in cents, leaving out those listed apart below:
   * goal purchases, transfers in and earmarked deposits.
   */
  netCents: number;
  purchases: { goalId: string; cents: number }[];
  /** Deposits that bring a goal's funding along with it. */
  transfersIn: { goalId: string; cents: number }[];
  /**
   * Deposits earmarked for a goal. One whose goal isn't here is shared as an
   * ordinary deposit, but still never counts toward the deposit rate.
   */
  earmarks: { goalId: string; cents: number }[];
  /**
   * One-off deposits in cents (`isOneOffDeposit`, #849), starting balances
   * included. They stay in `netCents`, funding goals
   * as any deposit does, but never count toward the deposit rate.
   */
  oneOffCents: number;
  closingGoalIds: string[];
  /** Goals deleted that day, which settle any money they still owe. */
  deletedGoalIds: string[];
}

function closingDays(goal: BudgetLedgerSavingsGoal): CalendarDay[] {
  return [
    // A goal closed and reopened on the same day never gave up its funding.
    ...goal.closedPeriods
      .filter((period) => period.closedAt < period.reopenedAt)
      .map((period) => period.closedAt),
    ...(goal.closedAt !== undefined ? [goal.closedAt] : []),
  ];
}

/**
 * The days a ledger's goal funding can change, in order: days with
 * transactions, goal closings or deletions, or goal settings changes
 * (`computeLedgerGoalFunding` replays them).
 */
export function ledgerEventDays(
  goals: BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
): LedgerEventDay[] {
  const days = new Map<CalendarDay, LedgerEventDay>();
  const dayOf = (date: CalendarDay) => {
    let day = days.get(date);
    if (day === undefined) {
      day = {
        date,
        netCents: 0,
        purchases: [],
        transfersIn: [],
        earmarks: [],
        oneOffCents: 0,
        closingGoalIds: [],
        deletedGoalIds: [],
      };
      days.set(date, day);
    }
    return day;
  };

  for (const ledgerDay of groupLedgerDays(transactions)) {
    const day = dayOf(ledgerDay.date);
    for (const tx of ledgerDay.transactions) {
      const link = goalLinkOf(tx);
      const cents = dollarsToWholeCents(tx.amount);
      if (link === undefined) {
        // Only a plain deposit has a kind; it stays in the day's net. A
        // negative one-off amount (only a restored file can hold one) counts
        // as ordinary spending, so it can't raise the day's inflow.
        if (isOneOffDeposit(tx)) day.oneOffCents += Math.max(0, cents);
        continue;
      }
      // A purchase or transfer in that no goal here owns stays in the day's
      // net, as the plain expense or deposit it now is.
      switch (link.kind) {
        case "purchase":
        case "transferOut": {
          const goalId = goalHolding(goals, link.goalId, ledgerDay.date, {
            fromCreation: false,
            unclaimed: false,
          });
          if (goalId !== undefined) day.purchases.push({ goalId, cents });
          break;
        }
        case "transferIn": {
          const goalId = goalArrivingWith(
            goals,
            link.goalId,
            ledgerDay.date,
            link.transferId,
          );
          if (goalId !== undefined) day.transfersIn.push({ goalId, cents });
          break;
        }
        case "earmark": {
          day.earmarks.push({
            goalId: goalEarmarkedOn(goals, link.goalId, ledgerDay.date),
            cents,
          });
          break;
        }
      }
    }
    // The ledger's own daily net, with the goal purchases added back and the
    // goal transfers in and earmarks taken out: they settle on their own in
    // the replay.
    day.netCents =
      dollarsToWholeCents(ledgerDay.net) +
      day.purchases.reduce((sum, purchase) => sum + purchase.cents, 0) -
      day.transfersIn.reduce((sum, transfer) => sum + transfer.cents, 0) -
      day.earmarks.reduce((sum, earmark) => sum + earmark.cents, 0);
  }
  for (const goal of goals) {
    for (const date of closingDays(goal))
      dayOf(date).closingGoalIds.push(goal.id);
    if (goal.deletedAt !== undefined)
      dayOf(goal.deletedAt).deletedGoalIds.push(goal.id);
    // A lowered target gives back its excess on the day it changed.
    for (const date of Object.keys(goal.priorSettings ?? {})) dayOf(date);
  }

  return [...days.values()].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
}
