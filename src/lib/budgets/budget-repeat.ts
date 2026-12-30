/**
 * The "Repeats" choices a Budget offers (#1307), and how each is stored: a
 * monthly Budget keeps a monthly amount and no cadence, and a faster one has
 * a cadence and an amount for each period. A Budget never repeats slower
 * than monthly: money for something further off belongs in a goal or a Bill.
 */
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayInIsoMonth,
  calendarDayNumber,
  calendarDayOfMonth,
} from "@/lib/dates";
import {
  type BudgetLedgerSavingsGoal,
  isBill,
  isBudget,
} from "@/lib/firebase/schema/savings-goals";
import { sameCadence } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { type Cadence, steadyMonthlyCents } from "@/lib/schedule";

/** The choices, in the order the dialog lists them. */
export const BUDGET_REPEATS = [
  "week",
  "twoWeeks",
  "twiceMonthly",
  "month",
] as const;

export type BudgetRepeat = (typeof BUDGET_REPEATS)[number];

/** What a Budget may spend, and how often: by the month, or by its cadence. */
export type BudgetAmount =
  | { cadence: Cadence; monthlyAmount?: undefined; periodAmount: number }
  | { cadence?: undefined; monthlyAmount: number; periodAmount?: undefined };

/**
 * The choice a stored cadence shows as; none is monthly. Undefined for one a
 * Budget doesn't offer, which can only have been stored some other way.
 */
export function budgetRepeatOf(
  cadence: Cadence | undefined,
): BudgetRepeat | undefined {
  if (cadence === undefined) return "month";
  switch (cadence.unit) {
    case "twiceMonthly":
      return "twiceMonthly";
    case "week":
      return cadence.every === 1
        ? "week"
        : cadence.every === 2
          ? "twoWeeks"
          : undefined;
    case "month":
      return undefined;
  }
}

// February's days, but in a leap year.
const SHORTEST_MONTH_DAYS = 28;

/**
 * Whether two days of the month are never the same day: the 28th to the 31st
 * all fall on February's last day, which would leave one period, not two.
 */
export function areDaysApart(firstDay: number, secondDay: number): boolean {
  return (
    firstDay !== secondDay &&
    Math.min(firstDay, secondDay) < SHORTEST_MONTH_DAYS
  );
}

/**
 * Throws when saving would give a Budget a cadence it can't have: a slower
 * one than its choices, a monthly one, which it stores as a monthly amount,
 * or two days of the month that can fall together (`areDaysApart`). Every
 * save goes through it (`rewriteLedgerGoals`, `createSavingsGoal`). A cadence
 * already stored is left alone, so its Budget still reads and takes its other
 * edits. Bills have their own.
 */
export function assertBudgetRepeats(
  before: BudgetLedgerSavingsGoal | undefined,
  after: Pick<BudgetLedgerSavingsGoal, "bill" | "cadence" | "refills">,
): void {
  if (!isBudget(after) || isBill(after)) return;
  if (before !== undefined && sameCadence(before.cadence, after.cadence))
    return;
  if (budgetRepeatOf(after.cadence) === undefined)
    throw new RangeError(
      "A Budget repeats weekly, every 2 weeks, twice a month or monthly",
    );
  if (
    after.cadence?.unit === "twiceMonthly" &&
    !areDaysApart(
      calendarDayOfMonth(after.cadence.anchorOn),
      after.cadence.secondDay,
    )
  )
    throw new RangeError("A Budget's two days must differ in every month");
}

/**
 * A cadence of every `every` weeks that starts a period on `startOn`,
 * anchored on its latest start on or before `day`: no period falls before
 * the anchor, and `day` needs one.
 */
export function weeksCadence(
  every: 1 | 2,
  startOn: CalendarDay,
  day: CalendarDay,
): Cadence {
  const step = 7 * every;
  const start = calendarDayNumber(startOn);
  const periods = Math.floor((calendarDayNumber(day) - start) / step);
  return {
    anchorOn: calendarDayFromNumber(start + periods * step),
    every,
    unit: "week",
  };
}

/**
 * A cadence that starts a period on two days of each month. It is anchored
 * in the December before `day`'s year: a month that has every day of the
 * month, so the 31st stays the 31st, and that `day` is always after.
 */
export function twiceMonthlyCadence(
  firstDay: number,
  secondDay: number,
  day: CalendarDay,
): Cadence {
  const december = `${String(Number(day.slice(0, 4)) - 1)}-12`;
  return {
    anchorOn: calendarDayInIsoMonth(december, firstDay),
    every: 1,
    secondDay,
    unit: "twiceMonthly",
  };
}

/**
 * `cadence` with periods back to `day`, on the same days as before: for a
 * Budget that takes it as if it had been created with it.
 */
export function cadenceReaching(cadence: Cadence, day: CalendarDay): Cadence {
  if (cadence.anchorOn <= day) return cadence;
  return cadence.unit === "twiceMonthly"
    ? twiceMonthlyCadence(
        Number(cadence.anchorOn.slice(8)),
        cadence.secondDay,
        day,
      )
    : cadence.unit === "week" && cadence.every <= 2
      ? weeksCadence(cadence.every === 1 ? 1 : 2, cadence.anchorOn, day)
      : cadence;
}

/**
 * What a Budget of `periodAmount` collects in a usual month, in dollars: the
 * same whatever day its periods start.
 */
export function steadyMonthlyAmount(
  repeat: Exclude<BudgetRepeat, "month">,
  periodAmount: number,
): number {
  // Any day does: only how often it repeats counts.
  const day = "2026-01-01";
  const cadence =
    repeat === "twiceMonthly"
      ? twiceMonthlyCadence(1, 15, day)
      : weeksCadence(repeat === "week" ? 1 : 2, day, day);
  return steadyMonthlyCents(cadence, dollarsToWholeCents(periodAmount)) / 100;
}
