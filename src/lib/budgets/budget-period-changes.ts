/**
 * Applies the changes saved to each Budget on a day to its periods, as the
 * ledger's replay reaches it (#1376, `period-money-change.ts`).
 */
import { centsFor } from "@/lib/budgets/budget-months";
import { updateCap } from "@/lib/budgets/budget-period-cap";
import {
  holdingOf,
  MONTHLY,
  noteMonths,
  type PeriodState,
} from "@/lib/budgets/budget-period-state";
import {
  currentPeriod,
  emptyPeriods,
  type PeriodMoney,
} from "@/lib/budgets/period-money";
import { restartPeriods } from "@/lib/budgets/period-money-change";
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
function settingsOn(goal: BudgetLedgerSavingsGoal, date: CalendarDay) {
  const { cadence, monthlyAmount, periodAmount } = goalSettingsOn(goal, date);
  const amount = cadence === undefined ? monthlyAmount : periodAmount;
  return amount === undefined
    ? undefined
    : { amount: dollarsToWholeCents(amount), cadence: cadence ?? MONTHLY };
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
  // One changed on the day it was created always had the new cap.
  updateCap(goal, money, date, goal.createdAt === date ? undefined : date);
  // Its opening is part of it (`newCollectedCents`), not taken yet.
  const has =
    goal.createdAt === date
      ? centsFor(forMonth, goal.id, calendarDayMonth(date))
      : held;
  fillPeriods(money, date, Math.max(0, has));
  return money;
}

/**
 * `money` with the settings of `date`. The current period keeps what it was
 * given, and nothing is given back.
 */
function changed(
  goal: BudgetLedgerSavingsGoal,
  money: PeriodMoney,
  { amount, cadence }: Pick<PeriodMoney, "amount" | "cadence">,
  date: CalendarDay,
  holding: Holding,
): PeriodMoney {
  const { every, unit } = money.cadence;
  if (cadence.unit !== unit || cadence.every !== every)
    return restartPeriods(money, { amount, cadence }, date, holding);
  if (!sameCadence(cadence, money.cadence)) {
    const ended = currentPeriod(money);
    moveDays(money, cadence, date, holding);
    // A move can begin a period, from which a lower cap applies.
    if (currentPeriod(money) !== ended) updateCap(goal, money, date, date);
  }
  // Later deposits fill each period to the new amount, higher or lower.
  if (amount < money.amount) money.isLowered = true;
  money.amount = amount;
  return money;
}

/**
 * Applies what changed on `date` in each Budget's amount or how it repeats
 * (#1376), to periods already brought up to that day (`startPeriods`).
 */
export function changePeriods(
  goals: readonly BudgetLedgerSavingsGoal[],
  date: CalendarDay,
  state: PeriodState,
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
      const money = changed(goal, before, settings, date, holding);
      state.periods.set(goal.id, money);
    }
    noteMonths(goal.id, date, state);
  }
}
