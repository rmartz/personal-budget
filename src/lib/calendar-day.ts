import { z } from "zod";

/**
 * A calendar day with no time or timezone, as `YYYY-MM-DD` (e.g. a picked
 * transaction date). It means the same day wherever it is read, and two of
 * them compare and sort correctly as plain strings.
 */
export type CalendarDay = string;

const CALENDAR_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

/** Whether `value` is a real calendar day written as `YYYY-MM-DD`. */
export function isCalendarDay(value: string): boolean {
  const match = CALENDAR_DAY_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const calendarDaySchema = z
  .string()
  .refine(isCalendarDay, { error: "Expected a YYYY-MM-DD calendar day" });

/** The calendar day `date` falls on in the local timezone. */
export function calendarDayOf(date: Date): CalendarDay {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** The calendar day UTC is on at `date`. */
function utcCalendarDayOf(date: Date): CalendarDay {
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * Whether `day` is today somewhere on Earth at `now`: on or after the day in
 * the furthest timezone behind UTC (UTC−12) and on or before the day in the
 * furthest ahead (UTC+14). A server, which can't know the user's timezone,
 * accepts the user's today with this.
 */
export function isTodaySomewhere(day: CalendarDay, now: Date): boolean {
  return (
    day >= utcCalendarDayOf(new Date(now.getTime() - 12 * HOUR_MS)) &&
    day <= latestTodayCalendarDay(now)
  );
}

/** The latest calendar day it is anywhere on Earth at `now`: the day in UTC+14. */
export function latestTodayCalendarDay(now: Date): CalendarDay {
  return utcCalendarDayOf(new Date(now.getTime() + 14 * HOUR_MS));
}

/**
 * The earliest calendar day it is anywhere on Earth at `now`: the day in
 * UTC−12. A server, which can't know the user's timezone, dates with it
 * what must never fall in a month the user hasn't reached; its month ends
 * everywhere exactly when `hasIsoMonthEndedEverywhere` says.
 */
export function earliestTodayCalendarDay(now: Date): CalendarDay {
  return utcCalendarDayOf(new Date(now.getTime() - 12 * HOUR_MS));
}

/**
 * `day` moved into the days it is today somewhere at `now` (see
 * `isTodaySomewhere`): a day before them becomes the earliest, one after
 * them the latest. A server bounds a browser's today with it, so a clock
 * that is wrong, or a tab that slept past midnight, still reads figures
 * rather than failing. Only the server's figures are bounded: what the
 * browser cuts itself follows its own clock.
 */
export function clampToTodaySomewhere(
  day: CalendarDay,
  now: Date,
): CalendarDay {
  const earliest = earliestTodayCalendarDay(now);
  const latest = latestTodayCalendarDay(now);
  return day < earliest ? earliest : day > latest ? latest : day;
}

/**
 * The last day whose transactions have posted at `now`, for a server figure
 * no browser asked for: the MCP tools and month closing (#1157). A
 * transaction dated on or before it counts in live figures, and one dated
 * after it is scheduled.
 *
 * The server can't know the user's timezone, so it takes the earliest day it
 * is anywhere (UTC−12) and never counts a transaction early; it can count one
 * up to 26 hours late for a user far east of UTC−12. Everything the app
 * shows is cut at the browser's own today instead (`usePostedThroughDay`),
 * which it sends with each read (`postedThrough`).
 */
export function serverPostedThroughDay(now: Date): CalendarDay {
  return earliestTodayCalendarDay(now);
}

/** Today in the local timezone. */
export function todayCalendarDay(): CalendarDay {
  return calendarDayOf(new Date());
}

// A calendar day has no timezone, so it is formatted as UTC midnight in UTC:
// the result never depends on the reader's zone.
const calendarDayFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

const calendarDayNoYearFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** A calendar day for display without its year, e.g. "Dec 3". */
export function formatCalendarDayNoYear(day: CalendarDay): string {
  const [year, month, date] = day.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, date);
  return calendarDayNoYearFormatter.format(utc);
}

/** A calendar day for display, e.g. "Dec 3, 2026". */
export function formatCalendarDay(day: CalendarDay): string {
  const [year, month, date] = day.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const utc = new Date(0);
  utc.setUTCFullYear(year, month - 1, date);
  return calendarDayFormatter.format(utc);
}

/** The `YYYY-MM` month a calendar day falls in. */
export function calendarDayMonth(day: CalendarDay): string {
  return day.slice(0, 7);
}

/** The 1st of a `YYYY-MM` month, as a calendar day. */
export function firstCalendarDayOfMonth(month: string): CalendarDay {
  return `${month}-01`;
}

/** Months since year 0 of the month a calendar day falls in. */
export function calendarDayMonthIndex(day: CalendarDay): number {
  return Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
}
