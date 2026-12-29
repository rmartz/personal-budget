/**
 * The "Repeats" choices a Bill offers in the MVP (#1291, design section 3),
 * and how each maps to a stored cadence. Any `every` is valid stored data, so
 * more choices later are only new entries here.
 */
import {
  type CalendarDay,
  calendarDayOfMonth,
  daysInIsoMonth,
} from "@/lib/dates";
import type { Cadence } from "@/lib/schedule";

/** The MVP's choices, in the order the dialog lists them. */
export const BILL_REPEATS = [
  "week",
  "twoWeeks",
  "twiceMonthly",
  "month",
  "quarter",
  "halfYear",
  "year",
] as const;

export type BillRepeat = (typeof BILL_REPEATS)[number];

const EVERY_MONTHS: Partial<Record<BillRepeat, number>> = {
  halfYear: 6,
  month: 1,
  quarter: 3,
  year: 12,
};

/**
 * The second day of the month a twice-a-month Bill defaults to: half a
 * month after its first due day, as the 1st and the 15th are.
 */
export function defaultSecondDay(firstDueOn: CalendarDay): number {
  const first = calendarDayOfMonth(firstDueOn);
  return first <= 14 ? first + 14 : first - 14;
}

/**
 * The stored cadence for a choice, anchored on the Bill's first due day.
 * `secondDay` is the other day of the month for twice a month, ignored
 * otherwise.
 */
export function cadenceOf(
  repeat: BillRepeat,
  firstDueOn: CalendarDay,
  secondDay: number,
): Cadence {
  switch (repeat) {
    case "week":
      return { anchorOn: firstDueOn, every: 1, unit: "week" };
    case "twoWeeks":
      return { anchorOn: firstDueOn, every: 2, unit: "week" };
    case "twiceMonthly":
      return {
        anchorOn: firstDueOn,
        every: 1,
        secondDay,
        unit: "twiceMonthly",
      };
    case "halfYear":
    case "month":
    case "quarter":
    case "year":
      return {
        anchorOn: firstDueOn,
        every: EVERY_MONTHS[repeat] ?? 1,
        unit: "month",
      };
  }
}

/**
 * The choice a stored cadence shows as, or undefined for one the MVP doesn't
 * offer (every 3 weeks, say), which the dialog then can't edit.
 */
export function repeatOf(cadence: Cadence): BillRepeat | undefined {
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
      return BILL_REPEATS.find(
        (repeat) => EVERY_MONTHS[repeat] === cadence.every,
      );
  }
}

/** Whether `day` is a day of the month every month has: 1 to 31. */
export function isDayOfMonth(day: number): boolean {
  return Number.isInteger(day) && day >= 1 && day <= daysInIsoMonth("2000-01");
}
