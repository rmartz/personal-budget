/**
 * What an edited Bill's funding hint projects from (#1291): an edit that
 * changes its schedule part way through a month changes which of the
 * month's due days count as passed over and which old payments count as
 * written (`monthNeed`), so the Edit dialog's hint must read the Bill
 * as the edit would store it, or it disagrees with the row after saving.
 */
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { replannedChanges } from "@/lib/bills/payment-records";
import { heldOnceLowered } from "@/lib/budgets/bill-lowering";
import { changesOf, projectionStart } from "@/lib/budgets/cadence-allowance";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { isLoweredOn, withSettingsRecorded } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import { type Cadence, sameSchedule } from "@/lib/schedule";

/** The schedule and amount an edit would give a Bill. */
export interface BillScheduleEdit {
  cadence: Cadence;
  periodAmount: number;
}

/** What a hint projects from: `BillRowFacts`' two projected figures. */
export type HintProjection = Pick<
  BillRowFacts,
  "projectedChangesCents" | "projectedFromAmount"
>;

/** What an edited Bill projects from, for a schedule and amount. */
export type ProjectedFrom = (edit: BillScheduleEdit) => HintProjection;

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
): HintProjection {
  const edited = withSettingsRecorded(
    bill,
    {
      ...bill,
      ...edit,
      ...(sameSchedule(bill.cadence, edit.cadence, day)
        ? {}
        : { paymentChanges: replannedChanges(bill, recentPayments, day) }),
    },
    day,
  );
  const before = dollarsToWholeCents(heldBeforeAmount);
  const held = isLoweredOn(edited, day)
    ? heldOnceLowered(edited, day, recentPayments, before)
    : before;
  const projected = projectionStart(edited, day, recentPayments, held);
  return {
    ...changesOf(projected),
    projectedFromAmount: projected.held / 100,
  };
}
