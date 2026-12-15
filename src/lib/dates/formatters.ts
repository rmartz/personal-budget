import { parseUtcIsoDay } from "@/lib/dates/iso-day";

/**
 * Display formatters for dates. Every `Intl.DateTimeFormat` lives here (the
 * `local/no-ad-hoc-date-format` lint rule keeps them out of other files), so
 * the same display is always formatted the same way.
 */

/** A day, such as "Jan 5, 2026". */
export const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

/** A date and time, as the user's own locale writes them. */
export const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

/** A month, such as "Jan 2026". */
export const monthYearFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

/**
 * A day stored with no timezone (a UTC-midnight instant), such as
 * "Jan 5, 2026". Formatting in UTC keeps it from shifting a day for users
 * west of Greenwich.
 */
export const utcDayFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** A month stored as a UTC instant, written out in full, such as "November 2026". */
export const utcLongMonthYearFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

/** A `YYYY-MM-DD` day for display, such as "Mar 1, 2026". It has no timezone, so it is formatted as UTC. */
export function formatCalendarDay(day: string): string {
  return utcDayFormatter.format(parseUtcIsoDay(day));
}
