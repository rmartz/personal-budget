import type { PaidDueDay } from "@/lib/budgets/bill-payments";
import {
  type BudgetMonthCollections,
  centsFor,
  setCents,
} from "@/lib/budgets/budget-months";
import {
  periodHeadroomCents,
  waitingCapCents,
} from "@/lib/budgets/budget-period-cap";
import { changePeriods } from "@/lib/budgets/budget-period-changes";
import type { BudgetPeriods } from "@/lib/budgets/budget-period-state";
import {
  emptyClosedPeriods,
  periodFigures,
  startPeriods,
} from "@/lib/budgets/budget-periods";
import {
  type AllowanceMemo,
  beyondCapCents,
} from "@/lib/budgets/cadence-allowance";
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
  /** Each Bill's last allowance (#1291, `cadenceAllowance`). */
  cadence: AllowanceMemo;
  /**
   * By Bill id, what each held when this month began, in cents
   * (`monthStartTracker`), and its payments (`paidDueDays`): what its
   * allowances are worked out from. `spentOn` is the last day each record,
   * of any kind, spent: a day's payments are spent only after its deposits.
   */
  bills: {
    held: Map<string, number>;
    paid: ReadonlyMap<string, readonly PaidDueDay[]>;
    spentOn: Map<string, CalendarDay>;
  };
  /** What is in each period of a Budget (#1307), never a Bill. */
  periods: BudgetPeriods;
}

/**
 * Collections for a ledger's replay, holding only each budget's opening
 * (`fixedOpenings`), as the allowance of the month it was created in.
 */
export function newCollectedCents(
  goals: readonly BudgetLedgerSavingsGoal[],
  opened: ReadonlyMap<string, number>,
  paid: ReadonlyMap<string, readonly PaidDueDay[]>,
): CollectedCents {
  const collected: CollectedCents = {
    bills: { held: new Map(), paid, spentOn: new Map() },
    cadence: new Map(),
    forMonth: new Map(),
    periods: new Map(),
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
 * can be told apart, and begins its periods through that day (#1307).
 */
export function startBudgetDay(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  balances: GoalBalances,
) {
  startBudgetMonth(collected, goals, date, balances);
  startPeriods(goals, date, { ...collected, balances });
}

/**
 * Applies the changes made to budgets on `date`, once the day has started
 * (`startBudgetDay`). None gives money back (#1376).
 */
export function changeBudgets(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  balances: GoalBalances,
) {
  changePeriods(goals, date, { ...collected, balances });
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
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  balances: GoalBalances,
  days: readonly { date: CalendarDay }[],
  throughDay: CalendarDay | undefined,
) {
  const day = [throughDay ?? "", days.at(-1)?.date ?? ""].sort().at(-1);
  return day === undefined || day === ""
    ? {}
    : periodFigures(goals, day, { ...collected, balances });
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
 * (`capsCarryOverOnly`). `spentCents` is everything it has spent. For one
 * with periods (#1307), that is what its current period has left of its own
 * money and what is in later ones (`periodHeadroomCents`), and what a lower
 * cap leaves it until the next (`waitingCapCents`); a Bill's derived cap
 * bounds all it holds but next month's collection.
 */
export function budgetHeadroomCents(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  spentCents: number,
): number {
  if (!capsCarryOverOnly(goal, date)) return 0;
  const money = collected.periods.get(goal.id);
  if (money !== undefined)
    return (
      periodHeadroomCents(money, spentCents) +
      waitingCapCents(goal, money, date)
    );
  // A Bill's cap leaves out only what it collected for next month, and
  // payments its schedule doesn't cost.
  return (
    beyondCapCents(goal, date, collected.bills) +
    centsFor(
      collected.forMonth,
      goal.id,
      shiftIsoMonth(calendarDayMonth(date), 1),
    )
  );
}

/**
 * Takes `removedCents` that left a budget on `date` (its closing, or a
 * lowered cap on one that caps all it holds) off what it collected for next
 * month first, then this month's allowance. So a budget that gave money back
 * is never counted as still holding it, and one that spent ahead still shows
 * it: what it collected may stay above what it holds. A Budget's periods are
 * emptied first, the last one first (`emptyClosedPeriods`).
 */
export function trimCollected(
  collected: CollectedCents,
  goalId: string,
  date: CalendarDay,
  removedCents: number,
  balances: GoalBalances,
) {
  if (collected.periods.has(goalId)) {
    const state = { ...collected, balances };
    emptyClosedPeriods(goalId, date, removedCents, state);
    return;
  }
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
