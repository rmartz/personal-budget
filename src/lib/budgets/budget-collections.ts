/**
 * How a deposit's money reaches the budgets in a ledger's replay (#759,
 * #1156, #1291): the two collection passes, now and ahead, in funding order,
 * and the months each collection is for.
 */
import {
  centsFor,
  type CollectedCents,
  setCents,
  startBudgetMonth,
} from "@/lib/budgets/budget-allowance";
import {
  cadenceAllowance,
  fundingTier,
  heldBeforeAllowanceCents,
} from "@/lib/budgets/cadence-allowance";
import {
  type CalendarDay,
  calendarDayMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  type BudgetNeed,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import { type GoalBalances, goalRoomCents } from "@/lib/goal-ledger-recipients";
import { closedSince, isGoalOpenOn } from "@/lib/goal-reflow";
import { goalSettingsOn } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * A budget's allowance for the month of `date` and for the next, in cents,
 * whatever it has collected of them (#1156): its monthly amount, or with a
 * cadence (#1291) its smoothed ones (`cadenceAllowance`). Undefined for one
 * saved without either, which collects up to its cap.
 */
function monthAllowances(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  balances: GoalBalances,
): { ahead: number; now: number } | undefined {
  const month = calendarDayMonth(date);
  const allowance = cadenceAllowance(collected.cadence, goal, date, () =>
    heldBeforeAllowanceCents(
      goal.id,
      balances,
      collected.spentAtMonthStart.get(goal.id) ?? 0,
      centsFor(collected.forMonth, goal.id, month),
      centsFor(collected.forMonth, goal.id, shiftIsoMonth(month, 1)),
    ),
  );
  if (allowance !== undefined) return allowance;
  const { monthlyAmount } = goalSettingsOn(goal, date);
  if (monthlyAmount === undefined) return undefined;
  const monthly = dollarsToWholeCents(monthlyAmount);
  return { ahead: monthly, now: monthly };
}

/**
 * How much more a budget may collect on `date`, in cents (#1156): what its
 * month's allowance is still short (`now`, spendable at once), and what it
 * hasn't collected for the next (`ahead`). Only the current month and the
 * next are ever funded. Undefined for one with no allowance
 * (`monthAllowances`).
 */
function collectionRooms(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  balances: GoalBalances,
): { ahead: number; now: number } | undefined {
  const allowances = monthAllowances(collected, goal, date, balances);
  if (allowances === undefined) return undefined;
  const month = calendarDayMonth(date);
  const collectedFor = (forMonth: string) =>
    centsFor(collected.forMonth, goal.id, forMonth);
  return {
    ahead: Math.max(
      0,
      allowances.ahead - collectedFor(shiftIsoMonth(month, 1)),
    ),
    now: Math.max(0, allowances.now - collectedFor(month)),
  };
}

/**
 * What each open budget needs from the deposits of `throughMonth`, or else
 * the last month the replay reached, and from the next month's, in cents by
 * budget id (#1354): its allowances, less what earlier months' deposits
 * collected for them. So a month's own deposits never change what it needs,
 * and lower what the next one does. A budget with no allowance
 * (`monthAllowances`) is left out. Call it once the replay is done.
 */
export function neededFromDeposits(
  goals: readonly BudgetLedgerSavingsGoal[],
  balances: GoalBalances,
  collected: CollectedCents,
  throughMonth: string | undefined,
): Map<string, BudgetNeed> {
  const needed = new Map<string, BudgetNeed>();
  const month = throughMonth ?? collected.month;
  if (month === undefined) return needed;
  // Its last day, so every settings change made in it counts.
  const date = lastCalendarDayOfIsoMonth(month);
  // A ledger with nothing dated this month hasn't reached it yet.
  startBudgetMonth(collected, goals, date, balances);
  for (const goal of goals) {
    if (!isBudget(goal) || !isGoalOpenOn(goal, date)) continue;
    const allowances = monthAllowances(collected, goal, date, balances);
    const rooms = collectionRooms(collected, goal, date, balances);
    if (allowances === undefined || rooms === undefined) continue;
    needed.set(goal.id, {
      nextMonth: rooms.ahead,
      thisMonth: Math.max(
        0,
        allowances.now - (collected.aheadAtMonthStart.get(goal.id) ?? 0),
      ),
    });
  }
  return needed;
}

/**
 * What each open budget collects of `cents` coming in on `date`, in cents by
 * budget id (#759). Budgets collect ahead of goals: first what each one's
 * month is still short, in priority order, then what each hasn't collected
 * for next month (`collectionRooms`). Neither counts towards its carryover
 * cap, so only those amounts bound it; a budget below zero collects them
 * too, so its collection repays what it overspent. One saved without a
 * monthly amount collects up to its cap, and a closed one still owed only
 * what it owes. Within each pass, Bills due in the month it collects for come
 * first, then the other budgets, then the Bills not due then (#1291,
 * `fundingTier`), each tier in priority order.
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
    .map((goal) => ({
      goal,
      priority: goalSettingsOn(goal, date).priority,
      tiers: {
        ahead: fundingTier(goal, date, "ahead"),
        now: fundingTier(goal, date, "now"),
      },
    }));
  const takes: Record<string, number> = {};
  let left = cents;
  // Every budget's short month first, then next month's amounts, each pass
  // in priority order (#1156): money to spend now comes before money ahead.
  for (const pass of ["now", "ahead"] as const) {
    const inOrder = [...budgets].sort(
      (a, b) =>
        a.tiers[pass] - b.tiers[pass] ||
        a.priority - b.priority ||
        a.goal.id.localeCompare(b.goal.id),
    );
    for (const { goal } of inOrder) {
      if (left <= 0) break;
      const rooms = collectionRooms(collected, goal, date, balances);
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
 * Adds what budgets collected on `date` to the months it is for: what their
 * month was still short first, the rest for next month (`collectionRooms`).
 * One with no monthly amount collects for next month, as before #1156.
 */
export function recordCollections(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  takes: Record<string, number>,
  balances: GoalBalances,
) {
  const month = calendarDayMonth(date);
  for (const [goalId, cents] of Object.entries(takes)) {
    const goal = goals.find((g) => g.id === goalId);
    const rooms =
      goal === undefined
        ? undefined
        : collectionRooms(collected, goal, date, balances);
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
