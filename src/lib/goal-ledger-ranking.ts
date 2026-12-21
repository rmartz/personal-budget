import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { isGoalOpenOn } from "@/lib/goal-reflow";
import { settingsInForceBefore } from "@/lib/settings-history";

/** The same goal across its records here, before and after a move. */
export const goalIdentity = (goal: BudgetLedgerSavingsGoal) =>
  goal.movedGoalId ?? goal.id;

/** A goal taking a share that day, before its rank among the others. */
export interface Placed {
  /** The day it closed, if it is closing that day or closed. */
  closedOn?: CalendarDay;
  goal: BudgetLedgerSavingsGoal;
  /** Closed before that day and still owed: it ranks above the open goals. */
  owing?: true;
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
 * Where a closing or closed goal ranks: its priority, and whether another
 * goal ranked above it, at the start of the day it closed.
 *
 * Each goes by its priority at the end of the day before, as do the others:
 * the gap it left closes up that day. A closing goal ranks among the goals
 * open the day before. A goal leaving that day (`isLeaving`) took part in
 * the whole day as it did before the move, so it ranks among the goals open
 * that day, those created or reopened that day included, behind those that
 * closed that day from its priority, as they ranked ahead of it then, and
 * level with the rest that had its priority.
 */
function standingOn(
  p: Placed & { closedOn: CalendarDay },
  isLeaving: (goalId: string) => boolean,
) {
  const day = p.closedOn;
  const leaving = isLeaving(p.goal.id);
  const priority = priorityBefore(p.goal, day);
  const wasThere = (other: BudgetLedgerSavingsGoal) =>
    wasOpenBefore(other, day) || (leaving && isGoalOpenOn(other, day));
  const closedThatDay = (other: BudgetLedgerSavingsGoal) =>
    wasOpenBefore(other, day) &&
    !isGoalOpenOn(other, day) &&
    !isLeaving(other.id);
  return {
    isAbove: (other: BudgetLedgerSavingsGoal) =>
      wasThere(other) &&
      (priorityBefore(other, day) < priority ||
        (leaving &&
          priorityBefore(other, day) === priority &&
          closedThatDay(other))),
    isLevel: (other: BudgetLedgerSavingsGoal) =>
      leaving &&
      wasThere(other) &&
      priorityBefore(other, day) === priority &&
      !closedThatDay(other),
  };
}

/**
 * The goals taking a share in rank order. The open goals keep their order
 * by priority. Each closing or closed goal then goes just after the last of
 * them, open or closed, that ranked above it when it closed (`standingOn`),
 * matched across moves, or first if none of those is still taking a share.
 * A goal leaving that day shares the rank after that with the open or
 * leaving goals that had its priority, if they are next; any other closing
 * or closed goal takes a rank of its own. Goals are placed latest-closed
 * first, a day's leaving goals after its other closings: a goal that ranked
 * above another when it closed was open then, so it closed later or the
 * same day from a better priority, and is already in place. Last, the closed
 * goals still owed move ahead of every other rank, keeping their order among
 * themselves (#759 UAT).
 */
export function inRankOrder(
  goals: BudgetLedgerSavingsGoal[],
  placed: Placed[],
  leavingToday: readonly string[],
): Placed[][] {
  const isLeaving = (goalId: string) => leavingToday.includes(goalId);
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
        Number(isLeaving(a.goal.id)) - Number(isLeaving(b.goal.id)) ||
        priorityBefore(a.goal, a.closedOn) -
          priorityBefore(b.goal, b.closedOn) ||
        goalIdentity(a.goal).localeCompare(goalIdentity(b.goal)) ||
        a.goal.id.localeCompare(b.goal.id),
    );
  for (const p of closed) {
    const standing = standingOn(p, isLeaving);
    const others = goals.filter(
      (other) => goalIdentity(other) !== goalIdentity(p.goal),
    );
    const wasAbove = new Set(others.filter(standing.isAbove).map(goalIdentity));
    const wasLevel = new Set(others.filter(standing.isLevel).map(goalIdentity));
    const above = order.findLastIndex((rank) =>
      rank.some((other) => wasAbove.has(goalIdentity(other.goal))),
    );
    const next = order[above + 1];
    const sharesNext = next?.every(
      (other) =>
        (other.closedOn === undefined || isLeaving(other.goal.id)) &&
        wasLevel.has(goalIdentity(other.goal)),
    );
    if (next !== undefined && sharesNext === true) next.push(p);
    else order.splice(above + 1, 0, [p]);
  }
  const isOwing = (rank: Placed[]) => rank.some((p) => p.owing === true);
  return [...order.filter(isOwing), ...order.filter((r) => !isOwing(r))];
}
