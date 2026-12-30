import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerSavingsGoal,
  type FirebaseBudgetLedgerSavingsGoal,
  isBill,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";

/** The ledger's open goals, in priority order and numbered from 1. */
function renumberOpenGoals(
  goals: BudgetLedgerSavingsGoal[],
): BudgetLedgerSavingsGoal[] {
  return goals
    .filter(isGoalOpen)
    .sort((a, b) => a.priority - b.priority)
    .map((goal, index) => ({ ...goal, priority: index + 1 }));
}

/**
 * Closes a goal among its ledger's goals: the ledger's other open goals close
 * up the gap in priorities. Its unspent funding is shared among the ledger's
 * other records on `closedAt` as it is replayed (`computeLedgerGoalFunding`).
 *
 * @param closedAt - The calendar day of closing, as `YYYY-MM-DD`. A day
 *   before the goal was created or last reopened, such as a backdated
 *   purchase's, closes it on that later day instead: closing never reaches
 *   back past the time the goal was last open.
 * @param closedByPurchase - The purchase that closes it, recorded with
 *   "Record and close goal"; left out when it is closed by hand. A goal
 *   closed by a purchase closes no earlier than its latest purchase, so none
 *   of its purchases is spent from it after it closed.
 * @returns Every goal of the ledger after closing, or `undefined` when the
 *   goal is missing or already closed.
 */
export function closeGoalAmong(
  goals: BudgetLedgerSavingsGoal[],
  goalId: string,
  closedAt: CalendarDay,
  closedByPurchase?: string,
): BudgetLedgerSavingsGoal[] | undefined {
  const goal = goals.find((g) => g.id === goalId);
  // A Bill isn't closed: it is deleted, which also drops its payments
  // written ahead (#1291).
  if (goal === undefined || !isGoalOpen(goal) || isBill(goal)) {
    return undefined;
  }
  const closingDay = closingDayFrom(
    goal.createdAt,
    goal.closedPeriods,
    closedByPurchase === undefined
      ? closedAt
      : latestDay(
          closedAt,
          goal.purchases.map((p) => p.date),
        ),
  );

  // Its rank among the open records, from 1, kept as its priority so undoing
  // the closing puts it back there (`undoClosing`): a Bill's priority may be
  // 0 or below (`firstOpenPriority`), so its stored number may not be one.
  const rank =
    goals
      .filter(isGoalOpen)
      .sort((a, b) => a.priority - b.priority)
      .findIndex((g) => g.id === goalId) + 1;
  return [
    ...goals.filter((g) => g.id !== goalId && !isGoalOpen(g)),
    {
      ...goal,
      priority: rank,
      closedAt: closingDay,
      ...(closedByPurchase !== undefined ? { closedByPurchase } : {}),
    },
    ...renumberOpenGoals(goals.filter((g) => g.id !== goalId)),
  ];
}

/**
 * Reopens a closed goal as the ledger's lowest-priority open goal. The days
 * it was closed are kept as a closed period, so it takes no funding for them
 * and the funding it gave up when closing stays with the records
 * that took it; it fills again from `reopenedAt` on.
 *
 * @param reopenedAt - The calendar day of reopening, as `YYYY-MM-DD`.
 * @returns Every goal of the ledger after reopening, or `undefined` when the
 *   goal is missing or already open.
 */
export function reopenGoalAmong(
  goals: BudgetLedgerSavingsGoal[],
  goalId: string,
  reopenedAt: CalendarDay,
): BudgetLedgerSavingsGoal[] | undefined {
  const goal = goals.find((g) => g.id === goalId);
  if (goal?.closedAt === undefined || isBill(goal)) return undefined;

  const open = renumberOpenGoals(goals);
  const { closedAt, ...rest } = goal;
  const reopened: BudgetLedgerSavingsGoal = {
    ...rest,
    // Reopened, it no longer closed on any purchase.
    closedByPurchase: undefined,
    closedPeriods: [...goal.closedPeriods, { closedAt, reopenedAt }],
    priority: open.length + 1,
  };
  return [
    ...goals.filter((g) => g.id !== goalId && !isGoalOpen(g)),
    ...open,
    reopened,
  ];
}

/**
 * `day`, or the day the goal was created or last reopened if later: closing
 * never reaches back past the time the goal was last open.
 */
function closingDayFrom(
  createdAt: CalendarDay | undefined,
  closedPeriods: Iterable<{ reopenedAt: CalendarDay }>,
  day: CalendarDay,
): CalendarDay {
  return [
    createdAt,
    ...[...closedPeriods].map((p) => p.reopenedAt),
  ].reduce<CalendarDay>(
    (latest, candidate) =>
      candidate !== undefined && candidate > latest ? candidate : latest,
    day,
  );
}

/** The latest of `day` and `days`. */
function latestDay(day: CalendarDay, days: Iterable<CalendarDay>): CalendarDay {
  return [...days].reduce((latest, d) => (d > latest ? d : latest), day);
}

/**
 * The day a goal closed by a purchase (`closedByPurchase`) should now close,
 * once its purchase `purchaseId` moves to `newDate`: the day of its latest
 * purchase (no earlier than it was created or last reopened,
 * `closingDayFrom`), as `closeGoalAmong` closed it. `undefined` for a goal
 * closed by hand, one whose closing day was since set otherwise, or one
 * since deleted, which keeps its closing day.
 */
export function purchaseClosingDay(
  goal: Partial<FirebaseBudgetLedgerSavingsGoal>,
  purchaseId: string,
  newDate: CalendarDay,
): CalendarDay | undefined {
  const purchase = goal.purchases?.[purchaseId];
  // A deleted goal stays closed where it was: it must never take funding
  // after it was deleted.
  if (purchase === undefined || goal.deletedAt !== undefined) return undefined;
  // Before #768 a single-purchase goal closed on its latest purchase too.
  if (goal.closedByPurchase === undefined && goal.kind !== "single")
    return undefined;
  const periods = Object.values(goal.closedPeriods ?? {});
  const others = Object.entries(goal.purchases ?? {})
    .filter(([id]) => id !== purchaseId)
    .map(([, other]) => other.date);
  const closedOn = (day: CalendarDay) =>
    closingDayFrom(goal.createdAt, periods, latestDay(day, others));
  return goal.closedAt === closedOn(purchase.date)
    ? closedOn(newDate)
    : undefined;
}
