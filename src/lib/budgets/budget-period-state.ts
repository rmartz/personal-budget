/** What a Budget's periods (`period-money.ts`) share with the ledger's replay. */
import {
  type BudgetMonthCollections,
  replaceCents,
} from "@/lib/budgets/budget-months";
import { currentPeriod, type PeriodMoney } from "@/lib/budgets/period-money";
import { aheadCents } from "@/lib/budgets/period-money-fill";
import type { Holding } from "@/lib/budgets/period-money-own";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";
import type { Cadence } from "@/lib/schedule";

/** Each Budget's periods, by its id; a Bill has none. */
export type BudgetPeriods = Map<string, PeriodMoney>;

/** What the periods read of the replay, and write back to it. */
export interface PeriodState {
  balances: GoalBalances;
  /**
   * What each collected by month, for the figures. A lower amount brings the
   * current month's total down for a monthly Budget; for a faster one it still
   * counts what was given back.
   */
  forMonth: BudgetMonthCollections;
  periods: BudgetPeriods;
  /** What each had spent when the month began. */
  spentAtMonthStart: ReadonlyMap<string, number>;
}

// A monthly Budget stores no cadence: its period is the calendar month.
export const MONTHLY: Cadence = {
  anchorOn: "2000-01-01",
  every: 1,
  unit: "month",
};

export function holdingOf(
  goalId: string,
  { funded, spent }: GoalBalances,
): Holding {
  const spentCents = spent.get(goalId) ?? 0;
  return { held: (funded.get(goalId) ?? 0) - spentCents, spent: spentCents };
}

/**
 * Notes what next month was given and, for a monthly Budget, this one: with
 * what it spent earlier in the month, if it repeated another way until then.
 */
export function noteMonths(
  goalId: string,
  date: CalendarDay,
  { forMonth, periods, spentAtMonthStart }: PeriodState,
) {
  const money = periods.get(goalId);
  if (money === undefined) return;
  const month = calendarDayMonth(date);
  const next = shiftIsoMonth(month, 1);
  replaceCents(forMonth, goalId, next, aheadCents(money, date));
  if (money.cadence !== MONTHLY) return;
  const spentBefore =
    money.spentBefore - (spentAtMonthStart.get(goalId) ?? money.spentBefore);
  replaceCents(
    forMonth,
    goalId,
    month,
    currentPeriod(money).filled + spentBefore,
  );
}
