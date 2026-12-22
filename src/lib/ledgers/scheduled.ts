import {
  type CalendarDay,
  calendarDaySchema,
  isTodaySomewhere,
} from "@/lib/calendar-day";

/**
 * The `postedThrough` a browser sends with a read: its local today, the day
 * its figures are cut at (#1157). The server can't know the user's timezone,
 * so, as for a cash cap's `changedOn`, it accepts only a day that is today
 * somewhere on Earth: a wrong day is off by about a day at most.
 */
export const postedThroughSchema = calendarDaySchema.refine(
  (day) => isTodaySomewhere(day, new Date()),
  { error: "postedThrough must be today" },
);

interface Dated {
  date: CalendarDay;
}

export interface ScheduledSplit<T extends Dated> {
  /** Dated on or before `through`: these count in live figures. */
  posted: T[];
  /** Dated after `through`: these count only from their date. */
  scheduled: T[];
}

/**
 * Whether a transaction has posted by `through`: the browser's local today in
 * the app (`usePostedThroughDay`), UTC−12's on the server alone
 * (`serverPostedThroughDay`). A transaction dated later is scheduled: it
 * counts only from its date (#1157). One dated today counts today, as the
 * app dates what it writes with the browser's today.
 */
export function isPosted(tx: Dated, through: CalendarDay): boolean {
  return tx.date <= through;
}

/**
 * Splits transactions into those posted by `through` and those scheduled
 * after it, each keeping its input order.
 */
export function splitScheduled<T extends Dated>(
  transactions: readonly T[],
  through: CalendarDay,
): ScheduledSplit<T> {
  const posted: T[] = [];
  const scheduled: T[] = [];
  for (const tx of transactions) {
    (isPosted(tx, through) ? posted : scheduled).push(tx);
  }
  return { posted, scheduled };
}

/** Only the transactions posted by `through`. */
export function postedTransactions<T extends Dated>(
  transactions: readonly T[],
  through: CalendarDay,
): T[] {
  return transactions.filter((tx) => isPosted(tx, through));
}
