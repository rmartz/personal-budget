import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  goalArrivingWith,
  goalEarmarkedOn,
  goalHolding,
} from "@/lib/goal-ledger-holders";
import { isLeftBehindOn } from "@/lib/goal-reflow";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";
import { groupLedgerDays } from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export interface LedgerEventDay {
  date: CalendarDay;
  /**
   * Deposits less expenses in cents, leaving out those listed apart below:
   * goal purchases, transfers out and in, and earmarked deposits.
   */
  netCents: number;
  purchases: { goalId: string; cents: number }[];
  /**
   * Each goal's funding leaving with it as it moves to another ledger, from
   * the record it leaves behind (`isLeftBehindOn`).
   */
  transfersOut: { goalId: string; cents: number }[];
  /** Deposits that bring a goal's funding along with it. */
  transfersIn: { goalId: string; cents: number }[];
  /**
   * Deposits earmarked for a goal. One whose goal isn't here is shared as an
   * ordinary deposit, but still never counts toward the deposit rate.
   */
  earmarks: { goalId: string; cents: number }[];
  closingGoalIds: string[];
  /**
   * The records goals left behind as they moved away open that day: each
   * left behind that day (`isLeftBehindOn`) with a transfer out.
   */
  leavingGoalIds: string[];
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
        transfersOut: [],
        transfersIn: [],
        earmarks: [],
        closingGoalIds: [],
        leavingGoalIds: [],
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
      if (link === undefined) continue;
      const cents = dollarsToWholeCents(tx.amount);
      // A purchase or transfer in that no goal here owns stays in the day's
      // net, as the plain expense or deposit it now is.
      switch (link.kind) {
        case "purchase":
        case "transferOut": {
          const goalId = goalHolding(goals, link.goalId, ledgerDay.date, {
            fromCreation: false,
            unclaimed: false,
          });
          if (goalId !== undefined) {
            const list =
              link.kind === "purchase" ? day.purchases : day.transfersOut;
            list.push({ goalId, cents });
          }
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
    // The ledger's own daily net, with the goal purchases and transfers out
    // added back and the goal transfers in and earmarks taken out: they
    // settle on their own in the replay.
    day.netCents =
      dollarsToWholeCents(ledgerDay.net) +
      day.purchases.reduce((sum, purchase) => sum + purchase.cents, 0) +
      day.transfersOut.reduce((sum, transfer) => sum + transfer.cents, 0) -
      day.transfersIn.reduce((sum, transfer) => sum + transfer.cents, 0) -
      day.earmarks.reduce((sum, earmark) => sum + earmark.cents, 0);
  }
  for (const goal of goals) {
    for (const date of closingDays(goal))
      dayOf(date).closingGoalIds.push(goal.id);
    const leftOn = goal.deletedAt;
    const leaving = leftOn === undefined ? undefined : days.get(leftOn);
    if (
      leaving !== undefined &&
      isLeftBehindOn(goal, leaving.date) &&
      leaving.transfersOut.some((transfer) => transfer.goalId === goal.id)
    )
      leaving.leavingGoalIds.push(goal.id);
    if (goal.deletedAt !== undefined)
      dayOf(goal.deletedAt).deletedGoalIds.push(goal.id);
    // A lowered target gives back its excess on the day it changed.
    for (const date of Object.keys(goal.priorSettings ?? {})) dayOf(date);
  }

  return [...days.values()].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
}
