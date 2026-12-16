import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerSavingsGoal,
  isGoalOpen,
  type SavingsGoalKind,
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
 * up the gap in priorities. Its unspent funding flows to them on `closedAt`
 * as the ledger is replayed (`computeLedgerGoalFunding`).
 *
 * @param closedAt - The calendar day of closing, as `YYYY-MM-DD`. A day
 *   before the goal was created or last reopened, such as a backdated
 *   purchase's, closes it on that later day instead: closing never reaches
 *   back past the time the goal was last open.
 * @returns Every goal of the ledger after closing, or `undefined` when the
 *   goal is missing or already closed.
 */
export function closeGoalAmong(
  goals: BudgetLedgerSavingsGoal[],
  goalId: string,
  closedAt: CalendarDay,
): BudgetLedgerSavingsGoal[] | undefined {
  const goal = goals.find((g) => g.id === goalId);
  if (goal === undefined || !isGoalOpen(goal)) return undefined;
  const closingDay = [
    goal.createdAt,
    ...goal.closedPeriods.map((period) => period.reopenedAt),
  ].reduce<CalendarDay>(
    (latest, day) => (day !== undefined && day > latest ? day : latest),
    closedAt,
  );

  return [
    ...goals.filter((g) => g.id !== goalId && !isGoalOpen(g)),
    { ...goal, closedAt: closingDay },
    ...renumberOpenGoals(goals.filter((g) => g.id !== goalId)),
  ];
}

/**
 * Reopens a closed goal as the ledger's lowest-priority open goal. The days
 * it was closed are kept as a closed period, so it takes no funding for them
 * and the funding it gave up when closing stays with the other goals; it
 * fills again from `reopenedAt` on.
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
  if (goal?.closedAt === undefined) return undefined;

  const open = renumberOpenGoals(goals);
  const { closedAt, ...rest } = goal;
  const reopened: BudgetLedgerSavingsGoal = {
    ...rest,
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
 * Whether a goal may become `kind`. Any goal may become multi-purchase, even
 * once closed; a goal may become single-purchase only while it has no
 * purchases, since its one purchase is what closes it.
 */
export function canSwitchGoalKind(
  goal: Pick<BudgetLedgerSavingsGoal, "purchases">,
  kind: SavingsGoalKind,
): boolean {
  return kind === "multi" || goal.purchases.length === 0;
}
