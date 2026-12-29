import {
  type CalendarDay,
  calendarDayFromNumber,
  calendarDayMonth,
  calendarDayNumber,
  calendarDayOfMonth,
  daysInIsoMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";

/** The days whose Bill payments an account counts, both ends included. */
export interface BillWindow {
  from: CalendarDay;
  to: CalendarDay;
}

/**
 * The month of Bill payments an account keeps cash for (#1291, design
 * section 4): from the day its balance was entered through the day before the
 * same day next month. When next month is too short to have that day, it runs
 * through next month's last day, so a Bill due then is never left out. It
 * follows only the day the balance was entered, never today, so the figures
 * don't move between entries.
 */
export function billWindow(enteredOn: CalendarDay): BillWindow {
  const nextMonth = shiftIsoMonth(calendarDayMonth(enteredOn), 1);
  const lastOfNext = lastCalendarDayOfIsoMonth(nextMonth);
  const day = calendarDayOfMonth(enteredOn);
  const to =
    day > daysInIsoMonth(nextMonth)
      ? lastOfNext
      : calendarDayFromNumber(calendarDayNumber(`${nextMonth}-01`) + day - 2);
  return { from: enteredOn, to };
}

/** Whether `day` is in the window. */
export function isInBillWindow(
  { from, to }: BillWindow,
  day: CalendarDay,
): boolean {
  return day >= from && day <= to;
}
