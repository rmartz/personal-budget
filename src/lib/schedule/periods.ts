/** The periods of a cadence, read off its due days (`cadence.ts`). */
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayMonth,
  calendarDayNumber,
  dayAfter,
  firstCalendarDayOfMonth,
  isoMonthsBetween,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import { type Cadence, dueDaysBetween } from "@/lib/schedule/cadence";

// Period starts by cadence, then by month: the same on every call, and asked
// for 36 months ahead on each allowance and for each Budget on every day of a
// replay, so each month is worked out once. They go when their cadence does.
const PERIOD_STARTS = new WeakMap<
  Cadence,
  Map<string, readonly CalendarDay[]>
>();

/**
 * The days in `month` (`YYYY-MM`) on which a period of `cadence` starts, or a
 * payment falls due, remembered. A period belongs to the month of the day it
 * starts.
 */
export function periodsStartingIn(
  cadence: Cadence,
  month: string,
): readonly CalendarDay[] {
  const byMonth =
    PERIOD_STARTS.get(cadence) ?? new Map<string, readonly CalendarDay[]>();
  PERIOD_STARTS.set(cadence, byMonth);
  const kept = byMonth.get(month);
  if (kept !== undefined) return kept;
  const starts = dueDaysBetween(
    cadence,
    firstCalendarDayOfMonth(month),
    lastCalendarDayOfIsoMonth(month),
  );
  byMonth.set(month, starts);
  return starts;
}

/** How many periods of `cadence` start in `month` (`YYYY-MM`). */
export function periodCountIn(cadence: Cadence, month: string): number {
  return periodsStartingIn(cadence, month).length;
}

/** One period of a cadence: its first and last day. */
export interface SchedulePeriod {
  end: CalendarDay;
  start: CalendarDay;
}

/** The day the period `day` is in starts, or undefined before the first. */
export function periodStartOn(
  cadence: Cadence,
  day: CalendarDay,
): CalendarDay | undefined {
  const month = calendarDayMonth(day);
  // Weeks are shorter than months, so `every` months back always reaches
  // the start.
  for (let back = 0; back <= cadence.every; back += 1) {
    const each = back === 0 ? month : shiftIsoMonth(month, -back);
    const start = periodsStartingIn(cadence, each).findLast(
      (starts) => starts <= day,
    );
    if (start !== undefined) return start;
  }
  return undefined;
}

/**
 * The period of `cadence` that `day` is in, from the day it starts through
 * the day before the next one, or undefined before the first period.
 */
export function periodContaining(
  cadence: Cadence,
  day: CalendarDay,
): SchedulePeriod | undefined {
  const start = periodStartOn(cadence, day);
  if (start === undefined) return undefined;
  const next = nextDueDay(cadence, dayAfter(day));
  return { end: calendarDayFromNumber(calendarDayNumber(next) - 1), start };
}

/** The first day on or after `from` on which `cadence` falls due. */
export function nextDueDay(cadence: Cadence, from: CalendarDay): CalendarDay {
  // Every cadence falls due within `every` years of its anchor or of `from`.
  const start = from > cadence.anchorOn ? from : cadence.anchorOn;
  for (let ahead = 0; ahead <= 12 * cadence.every; ahead += 1) {
    const month = shiftIsoMonth(calendarDayMonth(start), ahead);
    const next = periodsStartingIn(cadence, month).find((day) => day >= start);
    if (next !== undefined) return next;
  }
  throw new RangeError("No due day within its cycle");
}

/**
 * How many months, counting `month` (`YYYY-MM`) and the due month, until the
 * first month from `month` on in which `cadence` falls due: 1 when it falls
 * due in `month` itself, 3 from January for a payment due in March.
 */
export function monthsLeftUntilDue(cadence: Cadence, month: string): number {
  const next = nextDueDay(cadence, firstCalendarDayOfMonth(month));
  return isoMonthsBetween(month, calendarDayMonth(next)) + 1;
}
