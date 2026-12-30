/**
 * What an edited Bill's funding hint projects from (#1291): an edit that
 * changes its schedule part way through a month changes which of the
 * month's due days count as passed over and which old payments count as
 * written (`passedOverCents`), so the Edit dialog's hint must read the Bill
 * as the edit would store it, or it disagrees with the row after saving.
 */
import { projectedFromCents } from "@/lib/budgets/cadence-allowance";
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

/** What an edited Bill projects from, for a schedule and amount. */
export type ProjectedFrom = (edit: BillScheduleEdit) => number;

/**
 * What the hint projects from once `edit` is saved on `day`: what the Bill
 * held when this month began (`BillRowFacts.heldBeforeAmount`), read with
 * the cap and the passed-over days of the Bill as the save would record it
 * (`withSettingsRecorded`).
 */
export function projectedFromAfterEdit(
  bill: BudgetLedgerSavingsGoal,
  heldBeforeAmount: number,
  edit: BillScheduleEdit,
  day: CalendarDay,
): number {
  const edited = withSettingsRecorded(bill, { ...bill, ...edit }, day);
  return (
    projectedFromCents(edited, dollarsToWholeCents(heldBeforeAmount), day) / 100
  );
}
