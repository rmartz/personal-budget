import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayNumber,
} from "@/lib/dates";
import { type Cadence, dueDaysBetween } from "@/lib/schedule/cadence";

// Far enough ahead to see a yearly cadence's due days twice.
const SAME_SCHEDULE_DAYS = 800;

/**
 * Whether two cadences are the same schedule from `today` on: the same due
 * days, so an anchor moved by whole periods (the 15th of January to the
 * 15th of February) changes nothing: it brings no Bill's skipped payment
 * back, and restarts no Budget's current period.
 */
export function sameSchedule(
  a: Cadence | undefined,
  b: Cadence,
  today: CalendarDay,
): boolean {
  if (a === undefined) return false;
  const through = calendarDayFromNumber(
    calendarDayNumber(today) + SAME_SCHEDULE_DAYS,
  );
  const before = dueDaysBetween(a, today, through);
  const after = dueDaysBetween(b, today, through);
  return (
    before.length === after.length &&
    before.every((day, index) => day === after[index])
  );
}
