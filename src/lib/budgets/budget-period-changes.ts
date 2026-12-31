/**
 * Applies the changes saved to each Budget on a day to its periods, as the
 * ledger's replay reaches it (#1376, `period-money-change.ts`).
 */
import { centsFor } from "@/lib/budgets/budget-months";
import { settleForLess } from "@/lib/budgets/budget-period-cap";
import {
  holdingOf,
  MONTHLY,
  noteMonths,
  type PeriodState,
} from "@/lib/budgets/budget-period-state";
import {
  emptyPeriods,
  type PeriodMoney,
  type PeriodSettings,
} from "@/lib/budgets/period-money";
import { lowerAmount, restartPeriods } from "@/lib/budgets/period-money-change";
import { fillPeriods } from "@/lib/budgets/period-money-fill";
import { moveDays } from "@/lib/budgets/period-money-move";
import type { Holding } from "@/lib/budgets/period-money-own";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import { goalSettingsOn, sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** What each of a Budget's periods may use on `date`, and when they begin. */
function settingsOn(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
): PeriodSettings | undefined {
  const { cadence, monthlyAmount, periodAmount, targetAmount } = goalSettingsOn(
    goal,
    date,
  );
  const amount = cadence === undefined ? monthlyAmount : periodAmount;
  return amount === undefined
    ? undefined
    : {
        amount: dollarsToWholeCents(amount),
        cadence: cadence ?? MONTHLY,
        cap:
          targetAmount === undefined
            ? undefined
            : dollarsToWholeCents(targetAmount),
      };
}

/** A Budget's periods on the day it is created, or first has an amount. */
function firstPeriods(
  goal: BudgetLedgerSavingsGoal,
  { amount, cadence }: Pick<PeriodMoney, "amount" | "cadence">,
  date: CalendarDay,
  { balances, forMonth }: PeriodState,
): PeriodMoney {
  const { held, spent } = holdingOf(goal.id, balances);
  const money = emptyPeriods(cadence, amount, date, spent);
  // Its opening is part of it (`newCollectedCents`), not taken yet.
  const has =
    goal.createdAt === date
      ? centsFor(forMonth, goal.id, calendarDayMonth(date))
      : held;
  fillPeriods(money, date, Math.max(0, has));
  return money;
}

/** `money` with the settings of `date`, and what the change gives back. */
function changed(
  money: PeriodMoney,
  { amount, cadence, cap }: PeriodSettings,
  date: CalendarDay,
  holding: Holding,
): { money: PeriodMoney; released: number } {
  const { every, unit } = money.cadence;
  if (cadence.unit !== unit || cadence.every !== every)
    return restartPeriods(money, { amount, cadence, cap }, date, holding);
  if (!sameCadence(cadence, money.cadence))
    moveDays(money, { cadence, cap }, date, holding);
  if (amount < money.amount) {
    settleForLess(money, amount, holding);
    return { money, released: lowerAmount(money, amount, date, holding) };
  }
  // A raise moves nothing: later deposits fill the higher amount.
  money.amount = amount;
  return { money, released: 0 };
}

/**
 * Applies what changed on `date` in each Budget's amount or how it repeats
 * (#1376), to periods already brought up to that day (`startPeriods`).
 * `release` takes what one no longer needs off its funding.
 */
export function changePeriods(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  state: PeriodState,
  release: (goalId: string, cents: number) => void,
) {
  for (const goal of goals) {
    if (!isBudget(goal) || isBill(goal)) continue;
    if (goal.createdAt !== undefined && goal.createdAt > date) continue;
    const before = state.periods.get(goal.id);
    // The replay stops on every day a setting changed (`ledgerEventDays`).
    if (before !== undefined && goal.priorSettings?.[date] === undefined)
      continue;
    const settings = settingsOn(goal, date);
    if (settings === undefined) {
      state.periods.delete(goal.id);
      continue;
    }
    if (before === undefined)
      state.periods.set(goal.id, firstPeriods(goal, settings, date, state));
    else {
      const holding = holdingOf(goal.id, state.balances);
      const { money, released } = changed(before, settings, date, holding);
      state.periods.set(goal.id, money);
      release(goal.id, released);
    }
    noteMonths(goal.id, date, state);
  }
}
