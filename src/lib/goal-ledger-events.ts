import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { isGoalPurchase, isGoalTransferIn } from "@/lib/ledgers/goal-purchase";
import { groupLedgerDays } from "@/lib/reconciliation/ledger-balance";

/** An amount in dollars as a whole number of cents. */
export function inCents(amount: number): number {
  return Math.round(amount * 100);
}

export interface LedgerEventDay {
  date: CalendarDay;
  /** Deposits less expenses other than goal purchases, in cents. */
  netCents: number;
  purchases: { goalId: string; cents: number }[];
  /** Deposits that bring a goal's funding along with it (`isGoalTransferIn`). */
  transfersIn: { goalId: string; cents: number }[];
  closingGoalIds: string[];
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
 * transactions, goal closings, or goal settings changes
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
        closingGoalIds: [],
      };
      days.set(date, day);
    }
    return day;
  };

  const goalIds = new Set(goals.map((goal) => goal.id));
  for (const ledgerDay of groupLedgerDays(transactions)) {
    const day = dayOf(ledgerDay.date);
    for (const tx of ledgerDay.transactions) {
      // A purchase for a goal not among `goals` stays in the day's net, as
      // the plain expense it now is.
      if (
        isGoalPurchase(tx) &&
        tx.goalId !== undefined &&
        goalIds.has(tx.goalId)
      ) {
        day.purchases.push({ goalId: tx.goalId, cents: inCents(tx.amount) });
      }
      // Likewise a transfer in for a goal not among `goals` is a plain deposit.
      if (
        isGoalTransferIn(tx) &&
        tx.goalId !== undefined &&
        goalIds.has(tx.goalId)
      ) {
        day.transfersIn.push({ goalId: tx.goalId, cents: inCents(tx.amount) });
      }
    }
    // The ledger's own daily net, with the goal purchases added back and the
    // goal transfers in taken out: they settle on their own in the replay.
    day.netCents =
      inCents(ledgerDay.net) +
      day.purchases.reduce((sum, purchase) => sum + purchase.cents, 0) -
      day.transfersIn.reduce((sum, transfer) => sum + transfer.cents, 0);
  }
  for (const goal of goals) {
    for (const date of closingDays(goal))
      dayOf(date).closingGoalIds.push(goal.id);
    // A lowered target gives back its excess on the day it changed.
    for (const date of Object.keys(goal.priorSettings ?? {})) dayOf(date);
  }

  return [...days.values()].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
}
