import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayInIsoMonth,
  calendarDayMonth,
  calendarDayNumber,
  calendarDayOfMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { Cadence } from "@/lib/schedule/cadence";

/**
 * `cadence` as if it had been followed all along by a record first due on
 * `firstDueOn`: its anchor, which a new schedule puts on its own first due day,
 * goes back by whole cycles to the one nearest `firstDueOn`. Due days from the
 * old anchor on stay the same.
 */
export function cadenceSince(
  cadence: Cadence,
  firstDueOn: CalendarDay,
): Cadence {
  const { anchorOn, every, unit } = cadence;
  const anchor = calendarDayNumber(anchorOn);
  const first = calendarDayNumber(firstDueOn);
  if (unit === "week") {
    const cycles = Math.max(0, Math.round((anchor - first) / (every * 7)));
    return {
      ...cadence,
      anchorOn: calendarDayFromNumber(anchor - cycles * every * 7),
    };
  }
  const day = calendarDayOfMonth(anchorOn);
  let since = anchorOn;
  // A month without that day, such as the 31st, can't be the anchor: the later
  // due days would move. The next month back that has it covers it.
  let isShort = false;
  for (let back = every; ; back += every) {
    const each = calendarDayInIsoMonth(
      shiftIsoMonth(calendarDayMonth(anchorOn), -back),
      day,
    );
    const isNear =
      first - calendarDayNumber(each) <= calendarDayNumber(since) - first;
    if (!isNear && !isShort) return { ...cadence, anchorOn: since };
    isShort = calendarDayOfMonth(each) !== day;
    if (!isShort) since = each;
  }
}
