/**
 * When a cadence's periods start, or its payments fall due, read off the
 * calendar. Pure: no stored data, no clock.
 */
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayInIsoMonth,
  calendarDayMonth,
  calendarDayMonthIndex,
  calendarDayNumber,
  calendarDayOfMonth,
  firstCalendarDayOfMonth,
  shiftIsoMonth,
} from "@/lib/dates";

/**
 * How often a Budget's period starts, or a Bill's payment falls due (#1291).
 * - `week`: every `every` weeks from `anchorOn`.
 * - `month`: every `every` months from `anchorOn`'s month, on `anchorOn`'s day
 *   of the month, moved to the month's last day in a shorter month.
 * - `twiceMonthly`: every month from `anchorOn`, on `anchorOn`'s day and on
 *   `secondDay`, each moved to the month's end in the same way. `every` is 1.
 */
export interface Cadence {
  anchorOn: CalendarDay;
  every: number;
  secondDay?: number;
  unit: "month" | "twiceMonthly" | "week";
}

/** A `YYYY-MM` month. */
type IsoMonth = string;

function monthsBetween(from: IsoMonth, to: IsoMonth): number {
  return (
    calendarDayMonthIndex(firstCalendarDayOfMonth(to)) -
    calendarDayMonthIndex(firstCalendarDayOfMonth(from))
  );
}

function weeklyDueDays(
  cadence: Cadence,
  from: CalendarDay,
  through: CalendarDay,
): CalendarDay[] {
  const step = 7 * cadence.every;
  const anchor = calendarDayNumber(cadence.anchorOn);
  const start = calendarDayNumber(from);
  const end = calendarDayNumber(through);
  const days: CalendarDay[] = [];
  const skipped = Math.max(0, Math.ceil((start - anchor) / step));
  for (let day = anchor + skipped * step; day <= end; day += step) {
    days.push(calendarDayFromNumber(day));
  }
  return days;
}

/** The days of the month `month` on which `cadence` falls due, unsorted. */
function monthDueDays(cadence: Cadence, month: IsoMonth): CalendarDay[] {
  const anchorMonth = calendarDayMonth(cadence.anchorOn);
  const offset = monthsBetween(anchorMonth, month);
  if (offset < 0) return [];
  const anchorDay = calendarDayOfMonth(cadence.anchorOn);
  if (cadence.unit === "month") {
    return offset % cadence.every === 0
      ? [calendarDayInIsoMonth(month, anchorDay)]
      : [];
  }
  const days = [calendarDayInIsoMonth(month, anchorDay)];
  if (cadence.secondDay !== undefined) {
    days.push(calendarDayInIsoMonth(month, cadence.secondDay));
  }
  return days;
}

/**
 * The days from `from` through `through`, both included, on which `cadence`
 * falls due, in order. None falls before `anchorOn`. Twice a month, two days
 * that move to the same month end (the 30th and 31st, in February) are one.
 */
export function dueDaysBetween(
  cadence: Cadence,
  from: CalendarDay,
  through: CalendarDay,
): CalendarDay[] {
  const start = from > cadence.anchorOn ? from : cadence.anchorOn;
  if (start > through) return [];
  if (cadence.unit === "week") return weeklyDueDays(cadence, start, through);
  const days = new Set<CalendarDay>();
  const lastMonth = calendarDayMonth(through);
  for (
    let month = calendarDayMonth(start);
    month <= lastMonth;
    month = shiftIsoMonth(month, 1)
  ) {
    for (const day of monthDueDays(cadence, month)) {
      if (day >= start && day <= through) days.add(day);
    }
  }
  return [...days].sort();
}

/** The last day of a `YYYY-MM` month. */
function lastCalendarDayOfMonth(month: IsoMonth): CalendarDay {
  return calendarDayInIsoMonth(month, 31);
}

/**
 * The days in `month` (`YYYY-MM`) on which a period of `cadence` starts, or a
 * payment falls due. A period belongs to the month of the day it starts.
 */
export function periodsStartingIn(
  cadence: Cadence,
  month: IsoMonth,
): CalendarDay[] {
  return dueDaysBetween(
    cadence,
    firstCalendarDayOfMonth(month),
    lastCalendarDayOfMonth(month),
  );
}

/**
 * How many months, counting `month` (`YYYY-MM`) and the due month, until the
 * first month from `month` on in which `cadence` falls due: 1 when it falls
 * due in `month` itself, 3 from January for a payment due in March.
 */
export function monthsLeftUntilDue(cadence: Cadence, month: IsoMonth): number {
  const from = firstCalendarDayOfMonth(month);
  // Every cadence falls due within `every` years of its anchor or of `month`.
  const through = lastCalendarDayOfMonth(
    shiftIsoMonth(
      calendarDayMonth(from > cadence.anchorOn ? from : cadence.anchorOn),
      12 * cadence.every,
    ),
  );
  const [next] = dueDaysBetween(cadence, from, through);
  if (next === undefined) {
    throw new RangeError("A cadence's every must be a whole number, 1 or more");
  }
  return monthsBetween(month, calendarDayMonth(next)) + 1;
}
