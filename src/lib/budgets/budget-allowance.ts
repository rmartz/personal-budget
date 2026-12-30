import {
  type BudgetMonthCollections,
  centsFor,
  setCents,
} from "@/lib/budgets/budget-months";
import type { CadenceAllowance } from "@/lib/budgets/cadence-allowance";
import { periodFigures } from "@/lib/budgets/period-figures";
import type { ChangingState, PeriodPlans } from "@/lib/budgets/period-plan";
import {
  periodHeadroomCents,
  withExcessCounted,
} from "@/lib/budgets/period-plan-cap";
import {
  changePeriodPlans,
  startPeriodPlans,
} from "@/lib/budgets/period-plan-steps";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";
import { goalSettingsOn } from "@/lib/goal-settings";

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
  forMonth: BudgetMonthCollections;
  /** In cents by budget id: what it had spent when this month began. */
  spentAtMonthStart: Map<string, number>;
  /** The month the replay last reached. */
  month?: string;
  /**
   * By id, each Bill's allowance (#1291), fixed once a month
   * (`cadenceAllowance`).
   */
  cadence: Map<string, CadenceAllowance>;
  /** The plan of each budget with a cadence that isn't a Bill (#1307). */
  plans: PeriodPlans;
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
    cadence: new Map(),
    forMonth: new Map(),
    plans: new Map(),
    spentAtMonthStart: new Map(),
  };
  for (const goal of goals) {
    const cents = opened.get(goal.id) ?? 0;
    // A Bill's opening is money it holds, not an allowance: what it is set
    // aside lowers what its months collect (#1291, design section 1a).
    if (
      isBudget(goal) &&
      !isBill(goal) &&
      goal.createdAt !== undefined &&
      cents > 0
    )
      setCents(
        collected.forMonth,
        goal.id,
        calendarDayMonth(goal.createdAt),
        cents,
      );
  }
  return collected;
}

/**
 * Readies the budgets for `date`, before anything that day settles: notes
 * what each had spent when a new month begins, so its spending this month
 * can be told apart, and brings each period plan up to that day (#1307).
 */
export function startBudgetDay(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  balances: GoalBalances,
) {
  startBudgetMonth(collected, goals, date, balances);
  startPeriodPlans(collected.plans, date, {
    balances,
    forMonth: collected.forMonth,
  });
}

/**
 * Counts what `goal` holds past its carryover cap on `date` towards what its
 * month has still to collect, if it has a period plan (`withExcessCounted`).
 */
export function countPastCap(
  { forMonth, plans }: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  balances: GoalBalances,
) {
  const plan = plans.get(goal.id);
  if (plan === undefined) return;
  const state = { balances, forMonth };
  plans.set(goal.id, withExcessCounted(goal, plan, date, state));
}

/**
 * Applies the changes made to budgets on `date`, once the day has started
 * (`startBudgetDay`), and gives back what a lower amount no longer needs
 * (#1376): `release` takes it off the budget's funding.
 */
export function changeBudgets(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  balances: GoalBalances,
  release: ChangingState["release"],
) {
  changePeriodPlans(
    collected.plans,
    goals,
    date,
    (goalId) =>
      (balances.spent.get(goalId) ?? 0) -
      (collected.spentAtMonthStart.get(goalId) ?? 0),
    { balances, forMonth: collected.forMonth, release },
  );
}

function startBudgetMonth(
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
 * What each budget with a cadence has left in its period (`periodFigures`,
 * #1307) once the replay is done: on `throughDay`, or on the last of `days`
 * without it or past it.
 */
export function budgetPeriods(
  { forMonth, plans }: CollectedCents,
  balances: GoalBalances,
  days: readonly { date: CalendarDay }[],
  throughDay: CalendarDay | undefined,
) {
  const day = [throughDay ?? "", days.at(-1)?.date ?? ""].sort().at(-1);
  return day === undefined || day === ""
    ? {}
    : periodFigures(plans, day, { balances, forMonth });
}

/**
 * Whether a budget's cap on `date` limits only what it carries over from
 * earlier months, its carryover cap (#1156): any budget with a monthly
 * amount, or a cadence (#1291). One saved without either caps all it holds.
 */
export function capsCarryOverOnly(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): boolean {
  if (!isBudget(goal)) return false;
  const settings = goalSettingsOn(goal, date);
  return settings.monthlyAmount !== undefined || settings.cadence !== undefined;
}

/**
 * What a budget may hold on `date` beyond its carryover cap, in cents
 * (#1156): what is left of this month's allowance after this month's
 * spending, and what it has collected for next month. Neither counts towards
 * the cap. 0 for a record whose cap limits all it holds
 * (`capsCarryOverOnly`). `spentCents` is everything it has spent. With a
 * cadence (#1307), what its periods still need is beyond the cap too
 * (`periodHeadroomCents`); a Bill's derived cap bounds all it holds but next
 * month's collection.
 */
export function budgetHeadroomCents(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  spentCents: number,
): number {
  if (!capsCarryOverOnly(goal, date)) return 0;
  const plan = collected.plans.get(goal.id);
  if (plan !== undefined)
    return periodHeadroomCents(
      goal.id,
      plan,
      date,
      spentCents,
      collected.forMonth,
    );
  const month = calendarDayMonth(date);
  const nextMonth = centsFor(
    collected.forMonth,
    goal.id,
    shiftIsoMonth(month, 1),
  );
  if (isBill(goal)) return nextMonth;
  const spentThisMonth =
    spentCents - (collected.spentAtMonthStart.get(goal.id) ?? 0);
  return (
    nextMonth +
    Math.max(0, centsFor(collected.forMonth, goal.id, month) - spentThisMonth)
  );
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
