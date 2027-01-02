/**
 * Runs each Budget's periods (`period-money.ts`) through the ledger's replay:
 * begins them, puts what it collects in them, and reads what is left. Changes
 * to a Budget are in `budget-period-changes.ts`.
 */
import { centsFor, replaceCents } from "@/lib/budgets/budget-months";
import {
  carriedInCents,
  earlierLimit,
  updateCap,
} from "@/lib/budgets/budget-period-cap";
import {
  holdingOf,
  MONTHLY,
  noteMonths,
  type PeriodState,
} from "@/lib/budgets/budget-period-state";
import {
  beginPeriods,
  currentPeriod,
  laterCents,
  ownBalanceCents,
} from "@/lib/budgets/period-money";
import {
  fillPeriods,
  nextMonthNeedCents,
  notePaid,
  periodRooms,
  spreadLater,
  spreadLowered,
  takeFromLater,
} from "@/lib/budgets/period-money-fill";
import { type CalendarDay, calendarDayMonth, dayBefore } from "@/lib/dates";
import type {
  BudgetLedgerSavingsGoal,
  BudgetPeriodFigures,
} from "@/lib/firebase/schema/savings-goals";
import { periodContaining, periodStartOn } from "@/lib/schedule";

/** Brings each Budget's periods up to `date`. */
export function startPeriods(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  state: PeriodState,
) {
  for (const goal of goals) {
    const money = state.periods.get(goal.id);
    if (money === undefined) continue;
    const ended = currentPeriod(money);
    const start = periodStartOn(money.cadence, date);
    // The period that begins takes no more than a lower amount either.
    if (start !== undefined && start > ended.start)
      spreadLowered(money, dayBefore(start));
    beginPeriods(money, date, state.balances.spent.get(goal.id) ?? 0);
    const current = currentPeriod(money);
    updateCap(goal, money, date, current === ended ? undefined : current.start);
    spreadLater(money, date);
    noteMonths(goal.id, date, state);
  }
}

/** What a Budget may collect on `date`, or undefined if it has no periods. */
export function budgetRooms(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  { balances, periods }: Pick<PeriodState, "balances" | "periods">,
) {
  const money = periods.get(goal.id);
  return money === undefined
    ? undefined
    : periodRooms(money, date, earlierLimit(goal.id, money, balances));
}

/** Puts what a Budget collected on `date` in its periods. */
export function collectInPeriods(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  cents: number,
  state: PeriodState,
) {
  const money = state.periods.get(goal.id);
  if (money === undefined || cents <= 0) return;
  // Its funding already counts what it collected.
  const { funded, spent } = state.balances;
  const before = (funded.get(goal.id) ?? 0) - cents;
  const limit = earlierLimit(goal.id, money, {
    funded: new Map([[goal.id, before]]),
    spent,
  });
  const month = calendarDayMonth(date);
  const now = Math.min(cents, periodRooms(money, date, limit).now);
  const collected = centsFor(state.forMonth, goal.id, month);
  replaceCents(state.forMonth, goal.id, month, collected + now);
  fillPeriods(money, date, cents, limit);
  notePaid(money, date);
  noteMonths(goal.id, date, state);
}

/** Takes `cents` that left a closed Budget out of its periods, last first. */
export function emptyClosedPeriods(
  goalId: string,
  date: CalendarDay,
  cents: number,
  state: PeriodState,
) {
  const money = state.periods.get(goalId);
  if (money === undefined) return;
  const current = currentPeriod(money);
  const rest = cents - takeFromLater(money, cents);
  current.filled = Math.max(0, current.filled - rest);
  noteMonths(goalId, date, state);
}

/**
 * What each Budget with a cadence has left in its period on `date`, in
 * dollars by its id: all it holds that isn't in a later period.
 */
export function periodFigures(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  { balances, periods }: PeriodState,
): Record<string, BudgetPeriodFigures> {
  return Object.fromEntries(
    goals.flatMap(({ id }) => {
      const money = periods.get(id);
      if (money === undefined || money.cadence === MONTHLY) return [];
      const period = periodContaining(money.cadence, date);
      if (period === undefined) return [];
      const holding = holdingOf(id, balances);
      const { held, spent } = holding;
      const left = held - laterCents(money);
      const ownLeft = Math.max(0, ownBalanceCents(money, spent));
      return [
        [
          id,
          {
            availableAmount: left / 100,
            carriedInAmount: Math.max(0, carriedInCents(money, holding)) / 100,
            carriedOverLeftAmount: Math.max(0, left - ownLeft) / 100,
            end: period.end,
            nextMonthTarget: nextMonthNeedCents(money, date) / 100,
            start: period.start,
          },
        ],
      ];
    }),
  );
}
