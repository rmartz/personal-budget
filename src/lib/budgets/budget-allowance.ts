import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import { type GoalBalances, goalRoomCents } from "@/lib/goal-ledger-recipients";
import { closedSince, isGoalOpenOn } from "@/lib/goal-reflow";
import { goalSettingsOn } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What each budget has collected, and what it carried into each month (#759,
 * #1156), as the replay builds it up.
 */
export interface CollectedCents {
  /**
   * In cents by budget id, then by the month (`YYYY-MM`) the money is for:
   * a deposit collects first for its own month, spendable at once, then for
   * the next. The app shows what is for a later month apart from what it
   * can spend now.
   */
  forMonth: Map<string, Map<string, number>>;
  /**
   * In cents by budget id, then by month: what it held at the start of the
   * month beyond what was already collected for that month or a later one
   * (`startBudgetMonth`), never below zero.
   */
  carried: Map<string, Map<string, number>>;
  /**
   * What each budget opened with, in cents (`fixedOpenings`): all a budget
   * created during a month carries into it.
   */
  opened: ReadonlyMap<string, number>;
  /** The month the replay last reached. */
  month?: string;
}

/** Collections that start empty, for a ledger's replay. */
export function newCollectedCents(
  opened: ReadonlyMap<string, number>,
): CollectedCents {
  return { carried: new Map(), forMonth: new Map(), opened };
}

function centsFor(
  months: Map<string, Map<string, number>>,
  goalId: string,
  month: string,
): number {
  return months.get(goalId)?.get(month) ?? 0;
}

function setCents(
  months: Map<string, Map<string, number>>,
  goalId: string,
  month: string,
  cents: number,
) {
  const byMonth = months.get(goalId) ?? new Map<string, number>();
  byMonth.set(month, cents);
  months.set(goalId, byMonth);
}

/**
 * Notes, when the replay reaches a new month on `date`, what each budget
 * created before that month carries into it: what it holds beyond what was
 * already collected for this month or a later one. Spending a budget did
 * ahead, from money collected for this month, leaves it carrying nothing,
 * not less than nothing, so a catch-up never refills it.
 */
export function startBudgetMonth(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  balances: GoalBalances,
) {
  const month = calendarDayMonth(date);
  if (collected.month === month) return;
  collected.month = month;
  for (const goal of goals) {
    if (!isBudget(goal)) continue;
    if (
      goal.createdAt !== undefined &&
      calendarDayMonth(goal.createdAt) >= month
    )
      continue;
    const held =
      (balances.funded.get(goal.id) ?? 0) - (balances.spent.get(goal.id) ?? 0);
    let ahead = 0;
    for (const [forMonth, cents] of collected.forMonth.get(goal.id) ?? [])
      if (forMonth >= month) ahead += cents;
    setCents(collected.carried, goal.id, month, Math.max(0, held - ahead));
  }
}

/**
 * How much more a budget may collect on `date`, in cents (#1156): what its
 * month is still short of its monthly amount (`now`, spendable at once),
 * and what it hasn't collected for the next (`ahead`). Only the current
 * month and the next are ever funded. Undefined for one saved without a
 * monthly amount, which collects up to its cap.
 */
function collectionRooms(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): { ahead: number; now: number } | undefined {
  const { monthlyAmount } = goalSettingsOn(goal, date);
  if (monthlyAmount === undefined) return undefined;
  const monthly = dollarsToWholeCents(monthlyAmount);
  const month = calendarDayMonth(date);
  const carried =
    collected.carried.get(goal.id)?.get(month) ??
    // Created this month: it carries in only what it opened with.
    collected.opened.get(goal.id) ??
    0;
  return {
    ahead: Math.max(
      0,
      monthly - centsFor(collected.forMonth, goal.id, shiftIsoMonth(month, 1)),
    ),
    now: Math.max(
      0,
      monthly - carried - centsFor(collected.forMonth, goal.id, month),
    ),
  };
}

/**
 * What each open budget collects of `cents` coming in on `date`, in cents by
 * budget id (#759). Budgets collect ahead of goals: first what each one's
 * month is still short, in priority order, then what each hasn't collected
 * for next month (`collectionRooms`), each up to its room below its cap. A
 * budget below zero collects towards its cap too, so its collection repays
 * what it overspent.
 * One saved without a monthly amount collects up to its cap.
 */
export function budgetCollections(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  cents: number,
  balances: GoalBalances,
  collected: CollectedCents,
): Record<string, number> {
  const budgets = goals
    .filter(
      (goal) =>
        isBudget(goal) &&
        // A closed budget still owed collects until it is repaid: its room
        // is then only what it owes (`goalRoomCents`).
        (isGoalOpenOn(goal, date) || closedSince(goal, date) !== undefined) &&
        (goal.createdAt === undefined || goal.createdAt <= date),
    )
    .map((goal) => ({ goal, settings: goalSettingsOn(goal, date) }))
    .sort(
      (a, b) =>
        a.settings.priority - b.settings.priority ||
        a.goal.id.localeCompare(b.goal.id),
    );
  const takes: Record<string, number> = {};
  let left = cents;
  // Every budget's short month first, then next month's amounts, each pass
  // in priority order (#1156): money to spend now comes before money ahead.
  for (const pass of ["now", "ahead"] as const) {
    for (const { goal } of budgets) {
      if (left <= 0) break;
      const rooms = collectionRooms(collected, goal, date);
      // One with no monthly amount collects up to its cap, with next month.
      const monthLeft =
        rooms === undefined ? (pass === "now" ? 0 : Infinity) : rooms[pass];
      const taken = takes[goal.id] ?? 0;
      const take = Math.max(
        0,
        Math.min(
          left,
          monthLeft,
          goalRoomCents(goal, date, [], balances) - taken,
        ),
      );
      if (take > 0) {
        takes[goal.id] = taken + take;
        left -= take;
      }
    }
  }
  return takes;
}

/**
 * Takes `removedCents` that left a budget on `date` (a lowered cap, or its
 * closing) off what it collected for next month first, then what it
 * collected for this one, then what it carried into this one (its opening,
 * if it was created this month). So a budget that gave money back is never
 * counted as still holding it, and one that spent ahead still shows it: what
 * it collected may stay above what it holds.
 */
export function trimCollected(
  collected: CollectedCents,
  goalId: string,
  date: CalendarDay,
  removedCents: number,
) {
  const month = calendarDayMonth(date);
  let removing = removedCents;
  for (const forMonth of [shiftIsoMonth(month, 1), month]) {
    const cents = centsFor(collected.forMonth, goalId, forMonth);
    if (cents === 0) continue;
    const cut = Math.min(cents, removing);
    removing -= cut;
    if (cents > cut)
      setCents(collected.forMonth, goalId, forMonth, cents - cut);
    else collected.forMonth.get(goalId)?.delete(forMonth);
  }
  const carried =
    collected.carried.get(goalId)?.get(month) ?? collected.opened.get(goalId);
  if (carried !== undefined)
    setCents(collected.carried, goalId, month, Math.max(0, carried - removing));
}

/**
 * Adds what budgets collected on `date` to the months it is for: what their
 * month was still short first, the rest for next month (`collectionRooms`).
 * One with no monthly amount collects for next month, as before #1156.
 */
export function recordCollections(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  takes: Record<string, number>,
) {
  const month = calendarDayMonth(date);
  for (const [goalId, cents] of Object.entries(takes)) {
    const goal = goals.find((g) => g.id === goalId);
    const rooms =
      goal === undefined ? undefined : collectionRooms(collected, goal, date);
    const now = Math.min(cents, rooms?.now ?? 0);
    for (const [forMonth, add] of [
      [month, now],
      [shiftIsoMonth(month, 1), cents - now],
    ] as const)
      if (add > 0)
        setCents(
          collected.forMonth,
          goalId,
          forMonth,
          centsFor(collected.forMonth, goalId, forMonth) + add,
        );
  }
}
