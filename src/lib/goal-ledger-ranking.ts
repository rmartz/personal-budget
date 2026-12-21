import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { settingsInForceBefore } from "@/lib/settings-history";

/** The same goal across its records here, before and after a move. */
export const goalIdentity = (goal: BudgetLedgerSavingsGoal) =>
  goal.movedGoalId ?? goal.id;

/**
 * Whether `goal` is the record a goal left behind here on `date`, the day it
 * moved away open (`moveGoal`). Its funding was fixed at the end of that day
 * (`moveGoalWithFunding`), so that day it takes part as the goal did before
 * the move: it shares in all the day's money, at the rank it held, and its
 * transfer out and closing come last (`computeLedgerGoalFunding`).
 */
export function isLeavingOn(
  goal: Pick<BudgetLedgerSavingsGoal, "closedAt" | "deletedAt" | "movedGoalId">,
  date: CalendarDay,
): boolean {
  return (
    goal.movedGoalId !== undefined &&
    goal.deletedAt === date &&
    goal.closedAt === date
  );
}

/**
 * Whether `other` took a share alongside `goal` at the start of `day`: open
 * the day before, or, for a goal leaving that day, created that day too.
 */
function wasThereBefore(
  goal: BudgetLedgerSavingsGoal,
  other: BudgetLedgerSavingsGoal,
  day: CalendarDay,
): boolean {
  return (
    wasOpenBefore(other, day) ||
    (isLeavingOn(goal, day) && other.createdAt === day)
  );
}

/** A goal taking a share that day, before its rank among the others. */
export interface Placed {
  /** The day it closed, if it is closing that day or closed. */
  closedOn?: CalendarDay;
  goal: BudgetLedgerSavingsGoal;
  /** Its priority that day. */
  priority: number;
  roomCents: number;
}

/** Whether a goal was open at the end of the day before `day`. */
function wasOpenBefore(goal: BudgetLedgerSavingsGoal, day: CalendarDay) {
  if (goal.createdAt !== undefined && goal.createdAt >= day) return false;
  if (goal.closedAt !== undefined && goal.closedAt < day) return false;
  return !goal.closedPeriods.some(
    (period) => period.closedAt < day && day <= period.reopenedAt,
  );
}

/** A goal's priority at the end of the day before `day`. */
const priorityBefore = (goal: BudgetLedgerSavingsGoal, day: CalendarDay) =>
  settingsInForceBefore(
    { priority: goal.priority, targetAmount: goal.targetAmount },
    goal.priorSettings,
    day,
  ).priority;

/**
 * The goals taking a share in rank order. The open goals keep their order
 * by priority. Each closing or closed goal then goes just after the last of
 * them, open or closed, that ranked above it the day before it closed,
 * matched across moves, or first if none of those is still taking a share.
 * A goal leaving that day (`isLeavingOn`) also goes after the goals created
 * that day that ranked above it. Goals are placed latest-closed first: a
 * goal that ranked above another
 * when it closed was open then, so it closed later or the same day from a
 * better priority, and is already in place.
 */
export function inRankOrder(
  goals: BudgetLedgerSavingsGoal[],
  placed: Placed[],
): Placed[][] {
  const order: Placed[][] = [];
  const open = placed
    .filter((p) => p.closedOn === undefined)
    .sort((a, b) => a.priority - b.priority);
  for (const p of open) {
    const last = order.at(-1)?.[0];
    if (last?.closedOn === undefined && last?.priority === p.priority) {
      order[order.length - 1]?.push(p); // Equal priorities share a rank.
    } else order.push([p]);
  }
  const closed = placed
    .flatMap((p) =>
      p.closedOn === undefined ? [] : [{ ...p, closedOn: p.closedOn }],
    )
    .sort(
      (a, b) =>
        b.closedOn.localeCompare(a.closedOn) ||
        priorityBefore(a.goal, a.closedOn) -
          priorityBefore(b.goal, b.closedOn) ||
        a.goal.id.localeCompare(b.goal.id),
    );
  for (const p of closed) {
    const closedWith = priorityBefore(p.goal, p.closedOn);
    const wasAbove = new Set(
      goals
        .filter(
          (other) =>
            goalIdentity(other) !== goalIdentity(p.goal) &&
            wasThereBefore(p.goal, other, p.closedOn) &&
            priorityBefore(other, p.closedOn) < closedWith,
        )
        .map(goalIdentity),
    );
    const above = order.findLastIndex((rank) =>
      rank.some((other) => wasAbove.has(goalIdentity(other.goal))),
    );
    order.splice(above + 1, 0, [p]);
  }
  return order;
}
