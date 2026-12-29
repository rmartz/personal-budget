/**
 * `YYYY-MM` months, such as a reconciliation's month. A month has no
 * timezone, so each function says which calendar it reads: the user's local
 * one, UTC, or none (pure `YYYY-MM` arithmetic).
 */

const ISO_MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

/** Whether `value` is a real month written as `YYYY-MM`. */
export function isIsoMonth(value: string): boolean {
  return ISO_MONTH_PATTERN.test(value);
}

/** The local calendar month `date` falls in, as `YYYY-MM`. */
export function formatLocalIsoMonth(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}`;
}

/**
 * Moves a `YYYY-MM` month by `delta` months, across year boundaries. Pure
 * month arithmetic: no calendar or timezone is read.
 */
export function shiftIsoMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const index = (year ?? 0) * 12 + (monthNumber ?? 1) - 1 + delta;
  return `${pad(Math.floor(index / 12), 4)}-${pad((((index % 12) + 12) % 12) + 1, 2)}`;
}

/**
 * How many months `to` is after `from`, both `YYYY-MM`: negative when it is
 * before. Pure month arithmetic: no calendar or timezone is read.
 */
export function isoMonthsBetween(from: string, to: string): number {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  return (
    ((toYear ?? 0) - (fromYear ?? 0)) * 12 + (toMonth ?? 1) - (fromMonth ?? 1)
  );
}

// A `YYYY-MM` month is read as UTC midnight on its 1st and formatted in UTC,
// so the result never depends on the reader's zone.
const longMonthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

/**
 * A `YYYY-MM` month written out in full, such as "November 2026". It is read
 * and formatted in UTC, so it never depends on the reader's zone.
 */
export function formatIsoMonthLong(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return longMonthFormatter.format(
    Date.UTC(year ?? 0, (monthNumber ?? 1) - 1, 1),
  );
}

// The last zone to see a month end is UTC−12, whose midnight falls at 12:00
// UTC on the next month's 1st.
const LAST_MIDNIGHT_UTC_HOUR = 12;

/**
 * Whether `month` (`YYYY-MM`) is over in every timezone at `now`: from 12:00
 * UTC on the next month's 1st, when it ends at UTC−12. Read in UTC, so every
 * reader agrees.
 */
export function hasIsoMonthEndedEverywhere(month: string, now: Date): boolean {
  const [year, monthNumber] = shiftIsoMonth(month, 1).split("-").map(Number);
  const endsAt = Date.UTC(
    year ?? 0,
    (monthNumber ?? 1) - 1,
    1,
    LAST_MIDNIGHT_UTC_HOUR,
  );
  return now.getTime() >= endsAt;
}

// The first zone to start a month is UTC+14.
const FIRST_ZONE_OFFSET_MS = 14 * 60 * 60 * 1000;

/**
 * The latest month (`YYYY-MM`) that has begun anywhere at `now`: the month at
 * UTC+14. No user's local month can be later. Read in UTC, so every reader
 * agrees.
 */
export function latestIsoMonthAnywhere(now: Date): string {
  const ahead = new Date(now.getTime() + FIRST_ZONE_OFFSET_MS);
  return `${pad(ahead.getUTCFullYear(), 4)}-${pad(ahead.getUTCMonth() + 1, 2)}`;
}

const monthNameFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});

/** A `YYYY-MM` month's name alone, such as "March", read in UTC. */
export function formatIsoMonthName(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return monthNameFormatter.format(
    Date.UTC(year ?? 0, (monthNumber ?? 1) - 1, 1),
  );
}
