/**
 * What an edited Bill's funding hint projects from (#1291): an edit that
 * changes its schedule part way through a month changes which of the
 * month's due days count as passed over and which old payments count as
 * written (`monthNeed`), so the Edit dialog's hint must read the Bill
 * as the edit would store it, or it disagrees with the row after saving.
 */
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { heldOnceLowered } from "@/lib/budgets/bill-lowering";
import type { PaidDueDay } from "@/lib/budgets/bill-payments";
import {
  beyondCapCents,
  cadenceCapCents,
  projectedFromCents,
} from "@/lib/budgets/cadence-allowance";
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
 * The most a Bill created on `day` can open with, in cents: its cap, and what
 * the payments made that day cost beyond its schedule. An opening is taken
 * before they settle (`monthStartTracker`).
 */
function mostOpenedCents(
  bill: BudgetLedgerSavingsGoal,
  day: CalendarDay,
  paid: readonly PaidDueDay[],
): number {
  const payments = {
    paid: new Map([[bill.id, [...paid]]]),
    spentOn: new Map(),
  };
  return (
    (cadenceCapCents(bill, day) ?? Infinity) +
    beyondCapCents(bill, day, payments)
  );
}

/**
 * What an edited Bill held when the month of `day` began, in cents. One
 * changed on the day it was created always had its new settings, so it gives
 * nothing back, but opens with no more than they let it.
 */
function heldOnceEdited(
  edited: BudgetLedgerSavingsGoal,
  day: CalendarDay,
  paid: readonly PaidDueDay[],
  before: number,
): number {
  if (isLoweredOn(edited, day))
    return heldOnceLowered(edited, day, paid, before);
  return edited.createdAt === day
    ? Math.min(before, mostOpenedCents(edited, day, paid))
    : before;
}

/**
 * What the hint projects from once `edit` is saved on `day`: what the Bill
 * held when this month began, less what a lower amount would give back
 * (`heldOnceEdited`), and what the month would cost with the Bill as the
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
  const held = heldOnceEdited(edited, day, recentPayments, before);
  return projectedFromCents(edited, day, recentPayments, held) / 100;
}
