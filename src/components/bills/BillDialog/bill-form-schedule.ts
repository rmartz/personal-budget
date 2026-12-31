/**
 * The Bill dialog's schedule fields, and the cadence they save. An edit shows
 * the next due day in place of the stored anchor (`nextDueOf`), so this also
 * keeps what that hides: a Bill due on the 31st stays on it (#1340).
 */
import { nextDueOf, withDayOfMonth } from "@/lib/bills/bill-next-due";
import {
  type BillRepeat,
  cadenceOf,
  defaultSecondDay,
  isDayOfMonth,
  repeatOf,
} from "@/lib/bills/bill-repeat";
import {
  type CalendarDay,
  calendarDayMonth,
  calendarDayOfMonth,
  firstCalendarDayOfMonth,
  isCalendarDay,
  shiftIsoMonth,
} from "@/lib/dates";
import { type Cadence, sameSchedule } from "@/lib/schedule";

/** What the schedule fields hold. */
interface ScheduleFields {
  repeat: BillRepeat;
  /** "Next due": the day typed on a new Bill, or an edited one's next from today on. */
  firstDue: string;
  secondDay: string;
}

/** An edited Bill's schedule as its fields showed it when the form opened. */
interface LoadedSchedule extends ScheduleFields {
  /** The stored cadence, which an untouched schedule saves unchanged. */
  cadence: Cadence;
  /** The day of the month `firstDue` stands for (`nextDueOf`). */
  dayOfMonth: number;
  /** The day the form opened, which `firstDue` is the next due day from. */
  openedOn: CalendarDay;
}

export interface ScheduleForm extends ScheduleFields {
  /** Undefined on a new Bill; never changed by the fields. */
  loaded?: LoadedSchedule;
}

/** An edited Bill's schedule as its fields first show it on `today`. */
export function loadedSchedule(
  cadence: Cadence,
  today: CalendarDay,
): LoadedSchedule {
  const { dayOfMonth, nextDueOn, otherDay } = nextDueOf(cadence, today);
  return {
    cadence,
    dayOfMonth,
    firstDue: nextDueOn,
    openedOn: today,
    repeat: repeatOf(cadence) ?? "month",
    secondDay: otherDay === undefined ? "" : String(otherDay),
  };
}

/**
 * The day an empty "Next due" stands for: the 1st of next month on a new
 * monthly Bill (#1346). Undefined on every other schedule and on an edit,
 * which must name their day.
 */
export function defaultFirstDue(
  form: Pick<ScheduleForm, "loaded" | "repeat">,
  today: CalendarDay,
): CalendarDay | undefined {
  return form.loaded === undefined && form.repeat === "month"
    ? firstCalendarDayOfMonth(shiftIsoMonth(calendarDayMonth(today), 1))
    : undefined;
}

/** The second day of the month a twice-a-month Bill falls due on, as typed. */
function secondDayOf({ firstDue, secondDay }: ScheduleForm): number {
  return secondDay.trim() === ""
    ? defaultSecondDay(firstDue)
    : Number(secondDay);
}

/**
 * The form's cadence, or undefined until its due day is a day and, twice a
 * month, its second day is another one. An edit that leaves the schedule
 * alone keeps the stored one, so saving never moves its anchor. Otherwise the
 * next payment is on the due day shown.
 */
export function formCadence(form: ScheduleForm): Cadence | undefined {
  const { firstDue, loaded, repeat, secondDay } = form;
  const loadedDue = firstDue === loaded?.firstDue ? loaded : undefined;
  if (
    repeat === loadedDue?.repeat &&
    // Hidden otherwise, so a day typed there before is no change.
    (repeat !== "twiceMonthly" || secondDay === loadedDue.secondDay)
  ) {
    return loadedDue.cadence;
  }
  if (!isCalendarDay(firstDue)) return undefined;
  const typed = cadenceOf(repeat, firstDue, secondDayOf(form));
  // The day an edit opened on may stand for a later one: the 28th, say, for
  // the 31st.
  const dayOfMonth = loadedDue?.dayOfMonth ?? calendarDayOfMonth(firstDue);
  if (
    typed.unit === "twiceMonthly" &&
    (!isDayOfMonth(typed.secondDay) || typed.secondDay === dayOfMonth)
  ) {
    return undefined;
  }
  const cadence =
    loadedDue === undefined
      ? typed
      : withDayOfMonth(typed, dayOfMonth, loadedDue.openedOn);
  return cadence.unit === "twiceMonthly" &&
    cadence.secondDay === calendarDayOfMonth(cadence.anchorOn)
    ? undefined
    : cadence;
}

/** What saving does to a due day that the date shown doesn't tell. */
export type MonthEndDueDay =
  /** It stays `day`, the 31st say, though February 28th is shown. */
  | { day: number; kind: "kept" }
  /** The new schedule can't keep `from`, so it is `day`, as shown, from now on. */
  | { day: number; from: number; kind: "moved" };

/**
 * What becomes of an edited Bill's day of the month when the due day shown is
 * a shorter month's end in its place. Undefined when the Bill is due on the
 * day shown, or is no longer due by the month.
 */
export function monthEndDueDay(form: ScheduleForm): MonthEndDueDay | undefined {
  const { firstDue, loaded } = form;
  if (firstDue !== loaded?.firstDue) return undefined;
  const { dayOfMonth } = loaded;
  const shownDay = calendarDayOfMonth(firstDue);
  const cadence = formCadence(form);
  if (
    dayOfMonth === shownDay ||
    cadence === undefined ||
    cadence.unit === "week"
  ) {
    return undefined;
  }
  const isKept =
    calendarDayOfMonth(cadence.anchorOn) === dayOfMonth ||
    (cadence.unit === "twiceMonthly" && cadence.secondDay === dayOfMonth);
  return isKept
    ? { day: dayOfMonth, kind: "kept" }
    : { day: shownDay, from: dayOfMonth, kind: "moved" };
}

/** Whether the form names other due days than `before`'s (`editBillIn`). */
export function isRescheduled(
  form: ScheduleForm,
  before: Cadence,
  today: CalendarDay,
): boolean {
  const cadence = formCadence(form);
  return cadence !== undefined && !sameSchedule(before, cadence, today);
}
