/**
 * What an edited Bill's funding hint projects from (#1291): an edit that
 * changes its schedule part way through a month changes which of the
 * month's due days count as passed over and which old payments count as
 * written (`passedOverCents`), so the Edit dialog's hint must read the Bill
 * as the edit would store it, or it disagrees with the row after saving.
 */
import { passedOverCents } from "@/lib/budgets/cadence-allowance";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { withSettingsRecorded } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import type { Cadence } from "@/lib/schedule";

/** The schedule and amount an edit would give a Bill. */
export interface BillScheduleEdit {
  cadence: Cadence;
  periodAmount: number;
}

/**
 * `projectedFromAmount` (`BillRowFacts`, for the Bill as stored) with the
 * passed-over amount of the Bill as `edit` would leave it on `today`,
 * recorded the way the save records it (`withSettingsRecorded`).
 */
export function projectedFromAfterEdit(
  bill: BudgetLedgerSavingsGoal,
  projectedFromAmount: number,
  edit: BillScheduleEdit,
  today: CalendarDay,
): number {
  const heldBeforeCents =
    dollarsToWholeCents(projectedFromAmount) - passedOverCents(bill, today);
  const edited = withSettingsRecorded(bill, { ...bill, ...edit }, today);
  return (heldBeforeCents + passedOverCents(edited, today)) / 100;
}
