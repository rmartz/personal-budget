/**
 * When a cadence's periods start, or its payments fall due, read off the
 * calendar. Pure: no stored data, no clock. How it fits the Bills and Budgets
 * that use it: docs/schedule.md.
 */
import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayInIsoMonth,
  calendarDayMonth,
  calendarDayNumber,
  calendarDayOfMonth,
  dayAfter,
  firstCalendarDayOfMonth,
  isCalendarDay,
  isoMonthsBetween,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";

/**
 * Every `every` weeks from `anchorOn`, or every `every` months from
 * `anchorOn`'s month on `anchorOn`'s day of the month, moved to the month's
 * last day in a shorter month.
 */
interface EveryCadence {
  anchorOn: CalendarDay;
  every: number;
  unit: "month" | "week";
}

/**
 * Every month from `anchorOn`, on `anchorOn`'s day and on `secondDay`, each
 * moved to the month's end in the same way.
 */
interface TwiceMonthlyCadence {
  anchorOn: CalendarDay;
  every: 1;
  secondDay: number;
  unit: "twiceMonthly";
}

/** How often a Budget's period starts, or a Bill's payment falls due (#1291). */
export type Cadence = EveryCadence | TwiceMonthlyCadence;

const UNITS: readonly string[] = ["month", "twiceMonthly", "week"];

/**
 * Throws a `RangeError` for a cadence no schedule can follow, such as a
 * stored record the types can't vouch for: an unknown unit, an anchor that
 * isn't a real day, an `every` that isn't a whole number of 1 or more (a
 * negative one would never end a week loop), or, twice a month, an `every`
 * other than 1 or a second day that isn't a different day of the month.
 */
export function assertValidCadence(cadence: Cadence): void {
  if (!UNITS.includes(cadence.unit)) {
    throw new RangeError(
      "A cadence's unit must be week, twiceMonthly or month",
    );
  }
  if (!isCalendarDay(cadence.anchorOn)) {
    throw new RangeError("A cadence's anchorOn must be a YYYY-MM-DD day");
  }
  // Read as a plain number: a stored twice-a-month record can hold any.
  const every: number = cadence.every;
  if (!Number.isInteger(every) || every < 1) {
    throw new RangeError("A cadence's every must be a whole number, 1 or more");
  }
  if (cadence.unit !== "twiceMonthly") return;
  if (every !== 1) {
    throw new RangeError("Twice a month's every must be 1");
  }
  const { secondDay } = cadence;
  if (
    !Number.isInteger(secondDay) ||
    secondDay < 1 ||
    secondDay > 31 ||
    secondDay === calendarDayOfMonth(cadence.anchorOn)
  ) {
    throw new RangeError(
      "Twice a month needs a second day, 1–31, other than the anchor's",
    );
  }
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

/** The days of `month` (`YYYY-MM`) on which `cadence` falls due, unsorted. */
function monthDueDays(cadence: Cadence, month: string): CalendarDay[] {
  const offset = isoMonthsBetween(calendarDayMonth(cadence.anchorOn), month);
  if (offset < 0) return [];
  const anchorDay = calendarDayOfMonth(cadence.anchorOn);
  if (cadence.unit === "twiceMonthly") {
    return [
      calendarDayInIsoMonth(month, anchorDay),
      calendarDayInIsoMonth(month, cadence.secondDay),
    ];
  }
  return offset % cadence.every === 0
    ? [calendarDayInIsoMonth(month, anchorDay)]
    : [];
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
  assertValidCadence(cadence);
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

// Period starts by cadence and month: the same on every call, and asked for
// 36 months ahead on each allowance and for each Budget on every day of a
// replay, so each month is worked out once. Bounded so a long-lived server
// process never grows it without limit.
const PERIOD_STARTS = new Map<string, readonly CalendarDay[]>();
const PERIOD_STARTS_LIMIT = 50_000;

function cadenceKey(cadence: Cadence): string {
  const second = cadence.unit === "twiceMonthly" ? cadence.secondDay : "";
  return `${cadence.unit}|${String(cadence.every)}|${cadence.anchorOn}|${String(second)}`;
}

/**
 * The days in `month` (`YYYY-MM`) on which a period of `cadence` starts, or a
 * payment falls due, remembered. A period belongs to the month of the day it
 * starts.
 */
export function periodsStartingIn(
  cadence: Cadence,
  month: string,
): readonly CalendarDay[] {
  const key = `${cadenceKey(cadence)}|${month}`;
  const kept = PERIOD_STARTS.get(key);
  if (kept !== undefined) return kept;
  const starts = dueDaysBetween(
    cadence,
    firstCalendarDayOfMonth(month),
    lastCalendarDayOfIsoMonth(month),
  );
  if (PERIOD_STARTS.size >= PERIOD_STARTS_LIMIT) PERIOD_STARTS.clear();
  PERIOD_STARTS.set(key, starts);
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

/** How many periods of `cadence` start after `day` in its month. */
export function periodsLeftInMonth(cadence: Cadence, day: CalendarDay): number {
  return periodsStartingIn(cadence, calendarDayMonth(day)).filter(
    (start) => start > day,
  ).length;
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
