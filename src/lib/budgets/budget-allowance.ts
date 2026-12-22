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
 * What each budget has been given for each month, and what it had spent when
 * the month began (#759, #1156), as the replay builds it up.
 */
export interface CollectedCents {
  /**
   * In cents by budget id, then by the month (`YYYY-MM`) the money is for,
   * its allowance: a deposit collects first for its own month, spendable at
   * once, then for the next. A budget's opening is its first month's. The
   * app shows what is for a later month apart from what it can spend now.
   */
  forMonth: Map<string, Map<string, number>>;
  /** In cents by budget id: what it had spent when this month began. */
  spentAtMonthStart: Map<string, number>;
  /** The month the replay last reached. */
  month?: string;
}

/**
 * Collections for a ledger's replay, holding only each budget's opening
 * (`fixedOpenings`), as the allowance of the month it was created in.
 */
export function newCollectedCents(
  goals: readonly BudgetLedgerSavingsGoal[],
  opened: ReadonlyMap<string, number>,
): CollectedCents {
  const collected: CollectedCents = {
    forMonth: new Map(),
    spentAtMonthStart: new Map(),
  };
  for (const goal of goals) {
    const cents = opened.get(goal.id) ?? 0;
    if (isBudget(goal) && goal.createdAt !== undefined && cents > 0)
      setCents(
        collected.forMonth,
        goal.id,
        calendarDayMonth(goal.createdAt),
        cents,
      );
  }
  return collected;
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
 * Notes, when the replay reaches a new month on `date`, what each budget had
 * spent by then, so its spending this month can be told apart.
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
  for (const goal of goals)
    if (isBudget(goal))
      collected.spentAtMonthStart.set(
        goal.id,
        balances.spent.get(goal.id) ?? 0,
      );
}

/**
 * Whether a budget's cap on `date` limits only what it carries over from
 * earlier months, its carryover cap (#1156): any budget with a monthly
 * amount. One saved without a monthly amount caps all it holds.
 */
export function capsCarryOverOnly(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): boolean {
  return (
    isBudget(goal) && goalSettingsOn(goal, date).monthlyAmount !== undefined
  );
}

/**
 * What a budget may hold on `date` beyond its carryover cap, in cents
 * (#1156): what is left of this month's allowance after this month's
 * spending, and what it has collected for next month. Neither counts towards
 * the cap. 0 for a record whose cap limits all it holds
 * (`capsCarryOverOnly`). `spentCents` is everything it has spent.
 */
export function budgetHeadroomCents(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  spentCents: number,
): number {
  if (!capsCarryOverOnly(goal, date)) return 0;
  const month = calendarDayMonth(date);
  const spentThisMonth =
    spentCents - (collected.spentAtMonthStart.get(goal.id) ?? 0);
  return (
    centsFor(collected.forMonth, goal.id, shiftIsoMonth(month, 1)) +
    Math.max(0, centsFor(collected.forMonth, goal.id, month) - spentThisMonth)
  );
}

/**
 * How much more a budget may collect on `date`, in cents (#1156): what its
 * month's allowance is still short of its monthly amount (`now`, spendable
 * at once), and what it hasn't collected for the next (`ahead`). Only the
 * current month and the next are ever funded. Undefined for one saved
 * without a monthly amount, which collects up to its cap.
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
  return {
    ahead: Math.max(
      0,
      monthly - centsFor(collected.forMonth, goal.id, shiftIsoMonth(month, 1)),
    ),
    now: Math.max(0, monthly - centsFor(collected.forMonth, goal.id, month)),
  };
}

/**
 * What each open budget collects of `cents` coming in on `date`, in cents by
 * budget id (#759). Budgets collect ahead of goals: first what each one's
 * month is still short, in priority order, then what each hasn't collected
 * for next month (`collectionRooms`). Neither counts towards its carryover
 * cap, so only those amounts bound it; a budget below zero collects them
 * too, so its collection repays what it overspent. One saved without a
 * monthly amount collects up to its cap, and a closed one still owed only
 * what it owes.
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
      const room =
        rooms !== undefined && isGoalOpenOn(goal, date)
          ? Infinity
          : goalRoomCents(goal, date, [], balances) - taken;
      const take = Math.max(0, Math.min(left, monthLeft, room));
      if (take > 0) {
        takes[goal.id] = taken + take;
        left -= take;
      }
    }
  }
  return takes;
}

/**
 * Takes `removedCents` that left a budget on `date` (its closing, or a
 * lowered cap on one that caps all it holds) off what it collected for next
 * month first, then this month's allowance. So a budget that gave money back
 * is never counted as still holding it, and one that spent ahead still shows
 * it: what it collected may stay above what it holds.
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
