import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/**
 * The day the latest goal moved out of this ledger: the latest `deletedAt`
 * among the records goals left behind here (`movedGoalId`), or undefined if
 * no goal ever left. A move fixes the funding the goal took with it, so
 * deposits dated on or before that day keep what they are for (#991): no
 * earmark is set, changed or removed on them, and an earmarked deposit is
 * never re-dated into that span. Their amounts can still change.
 */
export function latestMoveOut(
  records: Pick<BudgetLedgerSavingsGoal, "deletedAt" | "movedGoalId">[],
): CalendarDay | undefined {
  let latest: CalendarDay | undefined;
  for (const record of records) {
    if (record.movedGoalId === undefined || record.deletedAt === undefined) {
      continue;
    }
    if (latest === undefined || record.deletedAt > latest) {
      latest = record.deletedAt;
    }
  }
  return latest;
}

/** Whether a deposit dated `date` keeps what it is for (`latestMoveOut`). */
export function isEarmarkFrozenOn(
  date: CalendarDay,
  frozenThrough: CalendarDay | undefined,
): boolean {
  return frozenThrough !== undefined && date <= frozenThrough;
}
