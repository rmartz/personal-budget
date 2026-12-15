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

/** Today in the local timezone. */
export function todayCalendarDay(): CalendarDay {
  return calendarDayOf(new Date());
}

/**
 * Local midnight of `day`, for formatting with a local `Intl.DateTimeFormat`.
 * Never store or compare the result: compare the `CalendarDay` itself.
 */
export function calendarDayToLocalDate(day: CalendarDay): Date {
  const [year, month, date] = day.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const local = new Date(0);
  local.setFullYear(year, month - 1, date);
  local.setHours(0, 0, 0, 0);
  return local;
}

/** The `YYYY-MM` month a calendar day falls in. */
export function calendarDayMonth(day: CalendarDay): string {
  return day.slice(0, 7);
}
