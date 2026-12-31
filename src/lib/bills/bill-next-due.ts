/**
 * How a Bill's stored schedule shows in its Edit dialog (#1340): by its next
 * due day, not by the anchor, the first day it was ever due.
 */
import {
  type CalendarDay,
  calendarDayInIsoMonth,
  calendarDayMonth,
  calendarDayOfMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import { type Cadence, nextDueDay } from "@/lib/schedule";

/** A cadence as the days its next payments fall on. */
export interface NextDue {
  /** The first day on or after today it falls due. */
  nextDueOn: CalendarDay;
  /**
   * The day of the month that due day stands for: 31 for a Bill due on the
   * 31st, even when `nextDueOn` is February 28th.
   */
  dayOfMonth: number;
  /** Twice a month: the other day of the month it falls due on. */
  otherDay?: number;
}

/** When `cadence` next falls due, on or after `today`. */
export function nextDueOf(cadence: Cadence, today: CalendarDay): NextDue {
  const nextDueOn = nextDueDay(cadence, today);
  const anchorDay = calendarDayOfMonth(cadence.anchorOn);
  switch (cadence.unit) {
    case "week":
      return { dayOfMonth: calendarDayOfMonth(nextDueOn), nextDueOn };
    case "month":
      return { dayOfMonth: anchorDay, nextDueOn };
    case "twiceMonthly": {
      const isAnchorDay =
        calendarDayInIsoMonth(calendarDayMonth(nextDueOn), anchorDay) ===
        nextDueOn;
      return isAnchorDay
        ? { dayOfMonth: anchorDay, nextDueOn, otherDay: cadence.secondDay }
        : { dayOfMonth: cadence.secondDay, nextDueOn, otherDay: anchorDay };
    }
  }
}

/**
 * `cadence`, anchored on its next due day from `today`, moved to an anchor
 * that keeps `dayOfMonth`: a Bill due on the 31st whose next payment is
 * February 28th stays on the 31st. The anchor is the latest month of its
 * cycle, up to a year back, that has that day and leaves the next due day
 * where it is. When none does, the due day itself stays the anchor: the next
 * payment is always on the day the user sees.
 */
export function withDayOfMonth(
  cadence: Cadence,
  dayOfMonth: number,
  today: CalendarDay,
): Cadence {
  if (cadence.unit === "week") return cadence;
  const nextDueOn = cadence.anchorOn;
  const dueMonth = calendarDayMonth(nextDueOn);
  for (let back = 0; back <= 12; back += cadence.every) {
    const anchorOn = calendarDayInIsoMonth(
      shiftIsoMonth(dueMonth, -back),
      dayOfMonth,
    );
    const moved = { ...cadence, anchorOn };
    if (
      calendarDayOfMonth(anchorOn) === dayOfMonth &&
      nextDueDay(moved, today) === nextDueOn
    ) {
      return moved;
    }
  }
  return cadence;
}
