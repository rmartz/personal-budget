/**
 * What an edited Bill's funding hint projects from (#1291): an edit that
 * changes its schedule part way through a month changes which of the
 * month's due days count as passed over and which old payments count as
 * written (`monthNeed`), so the Edit dialog's hint must read the Bill
 * as the edit would store it, or it disagrees with the row after saving.
 */
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { heldOnceLowered } from "@/lib/budgets/bill-lowering";
import { projectedFromCents } from "@/lib/budgets/cadence-allowance";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { isLoweredOn, withSettingsRecorded } from "@/lib/goal-settings";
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
 * held when this month began, less what a lower amount would give back
 * (`heldOnceLowered`), and what the month would cost with the Bill as the
 * save would record it (`withSettingsRecorded`). The replay does the same
 * once it is saved, except for a second edit on one day (#1363).
 */
export function projectedFromAfterEdit(
  bill: BudgetLedgerSavingsGoal,
  {
    heldBeforeAmount,
    recentPayments,
  }: Pick<BillRowFacts, "heldBeforeAmount" | "recentPayments">,
  edit: BillScheduleEdit,
  day: CalendarDay,
): number {
  const edited = withSettingsRecorded(bill, { ...bill, ...edit }, day);
  const before = dollarsToWholeCents(heldBeforeAmount);
  const held = isLoweredOn(edited, day)
    ? heldOnceLowered(edited, day, recentPayments, before)
    : before;
  return projectedFromCents(edited, day, recentPayments, held) / 100;
}
