import {
  paymentDropCents,
  withPaymentChangesBefore,
} from "@/lib/budgets/payment-changes";
import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
  type SavingsGoalSettings,
} from "@/lib/firebase/schema/savings-goals";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { settingsInForceOn, withPriorSettings } from "@/lib/settings-history";

/** A goal, stored or not, with the settings that steer its funding. */
interface GoalWithSettings extends SavingsGoalSettings {
  /** A Bill's changes to single payments (#1404). */
  paymentChanges?: BudgetLedgerSavingsGoal["paymentChanges"];
  priorSettings?: Record<CalendarDay, SavingsGoalSettings>;
}

/**
 * The goal's funding settings in force on `day`. A goal's current settings
 * apply from the day they were set; `priorSettings` keeps, under the day of
 * each change, the settings in force before it.
 */
export function goalSettingsOn(
  goal: GoalWithSettings,
  day: CalendarDay,
): SavingsGoalSettings {
  return settingsInForceOn(settingsOf(goal), goal.priorSettings, day);
}

/**
 * A goal's current settings, leaving out a monthly amount it lacks, a cap on
 * a budget with none (#1082), and a cadence on a monthly one (#1291).
 */
function settingsOf(goal: GoalWithSettings): SavingsGoalSettings {
  return {
    priority: goal.priority,
    ...(goal.targetAmount !== undefined
      ? { targetAmount: goal.targetAmount }
      : {}),
    ...(goal.monthlyAmount !== undefined
      ? { monthlyAmount: goal.monthlyAmount }
      : {}),
    ...(goal.cadence !== undefined ? { cadence: goal.cadence } : {}),
    ...(goal.periodAmount !== undefined
      ? { periodAmount: goal.periodAmount }
      : {}),
  };
}

/** Whether two cadences are the same schedule; absent equals absent. */
export function sameCadence(
  a: SavingsGoalSettings["cadence"],
  b: SavingsGoalSettings["cadence"],
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return (
    a.unit === b.unit &&
    a.every === b.every &&
    a.anchorOn === b.anchorOn &&
    (a.unit === "twiceMonthly" ? a.secondDay : undefined) ===
      (b.unit === "twiceMonthly" ? b.secondDay : undefined)
  );
}

/**
 * The goal with the settings, and the changes to its payments, it had before
 * a change on `day`, for what settles before the change. A target or cap
 * raised or removed that day applies already, as it does all day.
 */
export function goalBeforeChange<T extends GoalWithSettings>(
  current: T,
  day: CalendarDay,
): T {
  const goal = withPaymentChangesBefore(current, day);
  const before = goal.priorSettings?.[day];
  const target = goalSettingsOn(goal, day).targetAmount;
  return before === undefined
    ? goal
    : {
        ...goal,
        cadence: before.cadence,
        monthlyAmount: before.monthlyAmount,
        periodAmount: before.periodAmount,
        priority: before.priority,
        // Those before it still say what earlier days cost.
        priorSettings: Object.fromEntries(
          Object.entries(goal.priorSettings ?? {}).filter(
            ([changedOn]) => changedOn < day,
          ),
        ),
        targetAmount:
          before.targetAmount === undefined || target === undefined
            ? undefined
            : Math.max(before.targetAmount, target),
      };
}

/**
 * Whether a change on `day` may give money back, so what was spent that day
 * settles before it: a lower amount or target, or any other way to repeat,
 * which can need less even when it costs more. A Budget gives nothing back for
 * a lower amount or carryover cap, which reach its money as its next period
 * begins, but another repeat starts its periods over that day. One changed on
 * the day it was created always had its new settings.
 */
export function isLoweredOn(
  goal: GoalWithSettings &
    Pick<BudgetLedgerSavingsGoal, "bill" | "createdAt" | "refills">,
  day: CalendarDay,
): boolean {
  const before = goal.priorSettings?.[day];
  if (before === undefined || goal.createdAt === day) return false;
  const after = goalSettingsOn(goal, day);
  if (!sameCadence(after.cadence, before.cadence)) return true;
  const hasPeriods =
    isBudget(goal) &&
    !isBill(goal) &&
    (after.monthlyAmount ?? after.periodAmount) !== undefined;
  const isLess = (now = Infinity, then = Infinity) => now < then;
  return (
    !hasPeriods &&
    (isLess(after.targetAmount, before.targetAmount) ||
      isLess(after.monthlyAmount, before.monthlyAmount) ||
      isLess(after.periodAmount, before.periodAmount))
  );
}

/**
 * How much less the payments of a Bill changed on `day` cost than before, in
 * cents (`paymentDropCents`): the most a skipped or lowered payment gives
 * back. One changed on the day the Bill was created was always like that.
 */
export function paymentsLoweredBy(
  goal: GoalWithSettings & { createdAt?: CalendarDay },
  day: CalendarDay,
): number {
  if (goal.paymentChanges === undefined || goal.createdAt === day) return 0;
  return paymentDropCents(goal, day, (dueOn) => {
    // One already due keeps the amount in force on its due day (`monthNeed`).
    const then = dueOn < day ? dueOn : day;
    const before =
      then === goal.createdAt ? undefined : goal.priorSettings?.[then];
    const { periodAmount = 0 } = before ?? goalSettingsOn(goal, then);
    return dollarsToWholeCents(periodAmount);
  });
}

/** Whether a record may need less from `day` on, so it may give money back. */
export function mayGiveBackOn(
  goal: GoalWithSettings & { createdAt?: CalendarDay },
  day: CalendarDay,
): boolean {
  return isLoweredOn(goal, day) || paymentsLoweredBy(goal, day) > 0;
}

/**
 * The goal as `after` says, recording in its `priorSettings` the settings
 * `before` had if `after` changes them on `day`. Changes take effect from
 * that day on and never rewrite funding before it; several changes on one
 * day keep the settings from before the first. Every write of a goal's
 * settings goes through this.
 */
export function withSettingsRecorded<T extends GoalWithSettings>(
  before: GoalWithSettings | undefined,
  after: T,
  day: CalendarDay,
): T & Pick<GoalWithSettings, "priorSettings"> {
  if (
    before === undefined ||
    (before.priority === after.priority &&
      before.targetAmount === after.targetAmount &&
      before.monthlyAmount === after.monthlyAmount &&
      before.periodAmount === after.periodAmount &&
      sameCadence(before.cadence, after.cadence))
  ) {
    return after;
  }
  return {
    ...after,
    priorSettings: withPriorSettings(
      after.priorSettings,
      settingsOf(before),
      day,
    ),
  };
}
