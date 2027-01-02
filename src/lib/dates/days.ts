/**
 * Day arithmetic on `CalendarDay`s (`YYYY-MM-DD`). A calendar day has no
 * timezone, so these read no calendar but the proleptic Gregorian one: each
 * day is numbered from 1970-01-01 as UTC midnight, which every reader agrees
 * on.
 */
import {
  type CalendarDay,
  calendarDayMonthIndex,
  formatCalendarDay,
  formatCalendarDayNoYear,
} from "@/lib/calendar-day";

const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function dayParts(day: CalendarDay): [number, number, number] {
  return day.split("-").map(Number) as [number, number, number];
}

function utcMs(year: number, monthNumber: number, date: number): number {
  const utc = new Date(0);
  utc.setUTCFullYear(year, monthNumber - 1, date);
  return utc.getTime();
}

/** Days from 1970-01-01 to `day`: negative before it. */
export function calendarDayNumber(day: CalendarDay): number {
  const [year, monthNumber, date] = dayParts(day);
  return Math.round(utcMs(year, monthNumber, date) / DAY_MS);
}

/** The calendar day `dayNumber` days after 1970-01-01. */
export function calendarDayFromNumber(dayNumber: number): CalendarDay {
  const utc = new Date(dayNumber * DAY_MS);
  return `${pad(utc.getUTCFullYear(), 4)}-${pad(utc.getUTCMonth() + 1, 2)}-${pad(utc.getUTCDate(), 2)}`;
}

/** The day after `day`. */
export function dayAfter(day: CalendarDay): CalendarDay {
  return calendarDayFromNumber(calendarDayNumber(day) + 1);
}

export function dayBefore(day: CalendarDay): CalendarDay {
  return calendarDayFromNumber(calendarDayNumber(day) - 1);
}

/** The day of the week of `day`, 0 (Sunday) to 6 (Saturday). */
export function calendarDayWeekday(day: CalendarDay): number {
  // 1970-01-01, day 0, was a Thursday.
  return (((calendarDayNumber(day) + 4) % 7) + 7) % 7;
}

/** The day of the month of `day`, 1–31. */
export function calendarDayOfMonth(day: CalendarDay): number {
  return dayParts(day)[2];
}

/** How many days a `YYYY-MM` month has, February 29 included in a leap year. */
export function daysInIsoMonth(month: string): number {
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  return Math.round(
    (utcMs(year, monthNumber + 1, 1) - utcMs(year, monthNumber, 1)) / DAY_MS,
  );
}

/**
 * Day `dayOfMonth` of a `YYYY-MM` month, moved to the month's last day when
 * the month is shorter: the 31st of April is April 30, and the 30th of
 * February is the 28th, or the 29th in a leap year.
 */
export function calendarDayInIsoMonth(
  month: string,
  dayOfMonth: number,
): CalendarDay {
  return `${month}-${pad(Math.min(dayOfMonth, daysInIsoMonth(month)), 2)}`;
}

/** The last day of a `YYYY-MM` month. */
export function lastCalendarDayOfIsoMonth(month: string): CalendarDay {
  return calendarDayInIsoMonth(month, 31);
}

// A day further off than this in another year could be taken for one this year.
const MAX_MONTHS_WITHOUT_YEAR = 6;

/**
 * A calendar day for display beside `today`, with its year only when it could
 * be mistaken for a day this year: on December 29, 2026, March 3, 2027 is
 * "Mar 3" and December 3, 2027 is "Dec 3, 2027". Like the formatters it uses,
 * it reads no timezone.
 */
export function formatCalendarDayNear(
  day: CalendarDay,
  today: CalendarDay,
): string {
  const isSameYear = dayParts(day)[0] === dayParts(today)[0];
  const monthsApart = Math.abs(
    calendarDayMonthIndex(day) - calendarDayMonthIndex(today),
  );
  return isSameYear || monthsApart <= MAX_MONTHS_WITHOUT_YEAR
    ? formatCalendarDayNoYear(day)
    : formatCalendarDay(day);
}
