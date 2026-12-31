import { type CalendarDay, todayCalendarDay } from "@/lib/calendar-day";
import type { Draft } from "@/lib/reconciliation/input-drafts";
import {
  type InputFieldKey,
  type InputValues,
  toPatch,
} from "@/lib/reconciliation/input-fields";
import type { ReconciliationPatch } from "@/lib/reconciliation/reconciliation-patch";

type DraftEntry = [InputFieldKey, Draft];

/**
 * The drafts to send together, oldest first. A patch names one day for all its
 * balances, so those typed on different days go apart (#1352). The day of any
 * other input doesn't matter, so those go with the first.
 */
export function batchesByDay(
  waiting: DraftEntry[],
): { day: CalendarDay | undefined; drafts: DraftEntry[] }[] {
  const isDated = ([key]: DraftEntry) =>
    key.startsWith("accountBalances/") || key.startsWith("holdingBalances/");
  const dated = waiting.filter(isDated);
  const undated = waiting.filter((entry) => !isDated(entry));
  const days = [...new Set(dated.map(([, { day }]) => day))].sort();
  if (days.length === 0) {
    return undated.length > 0 ? [{ day: undefined, drafts: undated }] : [];
  }
  return days.map((day, index) => ({
    day,
    drafts: [
      ...dated.filter(([, draft]) => draft.day === day),
      ...(index === 0 ? undated : []),
    ],
  }));
}

/**
 * The patch for `values`, whose balances were typed on `day`. One sent on a
 * later day names it, so a balance typed before midnight, or retried days
 * later, keeps the day it was typed (#1352). A send otherwise means today.
 */
export function patchMadeOn(
  values: InputValues,
  day: CalendarDay | undefined,
): ReconciliationPatch {
  const patch = toPatch(values);
  return day !== undefined && day < todayCalendarDay()
    ? { ...patch, valuesDate: day }
    : patch;
}
