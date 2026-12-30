import {
  type CadenceAllowance,
  cadenceOn,
} from "@/lib/budgets/cadence-allowance";
import {
  type CalendarDay,
  calendarDayMonth,
  firstCalendarDayOfMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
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
  forMonth: Map<string, Map<string, number>>;
  /**
   * In cents by budget id: what it held when this month began, unspent, less
   * what it had collected ahead for this month (`heldAtMonthStartCents`).
   */
  heldAtMonthStart: Map<string, number>;
  /** In cents by budget id: what it had spent when this month began. */
  spentAtMonthStart: Map<string, number>;
  /** The month the replay last reached. */
  month?: string;
  /**
   * By budget id, the allowance of each one with a cadence (#1291), fixed
   * once a month (`cadenceAllowance`).
   */
  cadence: Map<string, CadenceAllowance>;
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
    heldAtMonthStart: new Map(),
    spentAtMonthStart: new Map(),
  };
  for (const goal of goals) {
    const cents = opened.get(goal.id) ?? 0;
    // A cadence's opening is money it holds, not an allowance: what it is
    // set aside lowers what its months collect (#1291, design section 1a).
    if (
      isBudget(goal) &&
      goal.createdAt !== undefined &&
      cents > 0 &&
      cadenceOn(goal, goal.createdAt) === undefined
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

export function centsFor(
  months: Map<string, Map<string, number>>,
  goalId: string,
  month: string,
): number {
  return months.get(goalId)?.get(month) ?? 0;
}

export function setCents(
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
 * spent and what it held by then, so this month's money can be told apart.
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
    if (isBudget(goal)) {
      const spent = balances.spent.get(goal.id) ?? 0;
      collected.spentAtMonthStart.set(goal.id, spent);
      collected.heldAtMonthStart.set(
        goal.id,
        (balances.funded.get(goal.id) ?? 0) -
          spent -
          centsFor(collected.forMonth, goal.id, month),
      );
    }
}

/**
 * What each budget held when `throughMonth` began, before its allowance for
 * it, in cents by budget id (#1354): everything collected for earlier months
 * and not spent, and the opening of one created during the month. Read once
 * the replay is done, it never depends on that month's deposits, even when a
 * lowered amount gave some of them back (`heldBeforeAllowanceCents` can't
 * tell). Empty without a `throughMonth`.
 */
export function heldAtMonthStartCents(
  collected: CollectedCents,
  goals: readonly BudgetLedgerSavingsGoal[],
  balances: GoalBalances,
  opened: ReadonlyMap<string, number>,
  throughMonth: string | undefined,
): Map<string, number> {
  if (throughMonth === undefined) return new Map();
  // A ledger with nothing dated this month hasn't reached it yet.
  startBudgetMonth(
    collected,
    goals,
    firstCalendarDayOfMonth(throughMonth),
    balances,
  );
  return new Map(
    goals.filter(isBudget).map((goal) => {
      const isNew =
        goal.createdAt !== undefined &&
        calendarDayMonth(goal.createdAt) === throughMonth;
      return [
        goal.id,
        (collected.heldAtMonthStart.get(goal.id) ?? 0) +
          (isNew ? (opened.get(goal.id) ?? 0) : 0),
      ];
    }),
  );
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
 * cadence (#1291), the cap already bounds what it holds after this month's
 * allowance (section 4a), so only next month's collection is beyond it.
 */
export function budgetHeadroomCents(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  spentCents: number,
): number {
  if (!capsCarryOverOnly(goal, date)) return 0;
  const month = calendarDayMonth(date);
  const nextMonth = centsFor(
    collected.forMonth,
    goal.id,
    shiftIsoMonth(month, 1),
  );
  if (cadenceOn(goal, date) !== undefined) return nextMonth;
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
