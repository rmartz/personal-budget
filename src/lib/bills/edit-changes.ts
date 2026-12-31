/**
 * What editing a Bill changes about its single payments (#1404): which follow
 * the Bill again, and which keep an amount or day of their own.
 */
import {
  hasOwnChange,
  isOnSchedule,
  skipOf,
} from "@/lib/bills/payment-records";
import { lastPaymentChange } from "@/lib/budgets/payment-changes";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type {
  BillPaymentChange,
  BudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";

/** What an edit of a Bill does to its payments. */
export interface PaymentsOnEdit {
  /** The coming payments the edit rewrites, or a new schedule removes. */
  followers: readonly BudgetLedgerTransaction[];
  isRescheduled: boolean;
  /** Its payments made by the day of the edit. */
  made: readonly { dueOn: CalendarDay }[];
  /** Every payment still to come. */
  upcoming: readonly BudgetLedgerTransaction[];
}

/**
 * The change to record for each payment, by due day, when `bill` becomes
 * `edited` on `today`. The save stores these (`editBillIn`) and the Edit
 * dialog's hint counts them (`projectedFromAfterEdit`), so the two agree.
 */
export function changesOnEdit(
  bill: BudgetLedgerSavingsGoal,
  edited: BudgetLedgerSavingsGoal,
  payments: PaymentsOnEdit,
  today: CalendarDay,
): Map<CalendarDay, BillPaymentChange> {
  return payments.isRescheduled
    ? replannedChanges(bill, payments, today)
    : sameScheduleChanges(bill, edited, payments);
}

/**
 * A payment that follows the edit follows the Bill again. One the edit leaves
 * as it was is recorded if `edited` no longer says what it costs or when it is
 * made: one before the payment whose edit gave the Bill its amount, or one the
 * user changed before changes were recorded. Otherwise it would count at the
 * new amount.
 */
function sameScheduleChanges(
  bill: BudgetLedgerSavingsGoal,
  edited: BudgetLedgerSavingsGoal,
  { followers, upcoming }: PaymentsOnEdit,
): Map<CalendarDay, BillPaymentChange> {
  const changes = new Map<CalendarDay, BillPaymentChange>();
  for (const tx of upcoming) {
    const { amount, billDueOn, date } = tx;
    if (billDueOn === undefined) continue;
    if (followers.includes(tx)) {
      if (hasOwnChange(bill, billDueOn))
        changes.set(billDueOn, { followsBill: true });
      continue;
    }
    const own = lastPaymentChange(edited.paymentChanges?.[billDueOn]);
    const known =
      own === undefined || "followsBill" in own
        ? isOnSchedule(edited, billDueOn)
          ? { amount: edited.periodAmount, date: billDueOn }
          : undefined
        : own;
    if (known?.amount !== amount || known.date !== date)
      changes.set(billDueOn, { amount, date });
  }
  return changes;
}

/**
 * A payment due from `today` on is written again as the new schedule has it,
 * an edited or skipped one too, unless it was made early. One due before,
 * moved to a later day, is gone with the schedule it was for, so it counts as
 * skipped.
 */
function replannedChanges(
  bill: BudgetLedgerSavingsGoal,
  { made, upcoming }: PaymentsOnEdit,
  today: CalendarDay,
): Map<CalendarDay, BillPaymentChange> {
  const changes = new Map<CalendarDay, BillPaymentChange>();
  for (const dueOn of Object.keys(bill.paymentChanges ?? {}))
    if (
      dueOn >= today &&
      hasOwnChange(bill, dueOn) &&
      !made.some((payment) => payment.dueOn === dueOn)
    )
      changes.set(dueOn, { followsBill: true });
  for (const tx of upcoming)
    if (tx.billDueOn !== undefined && tx.billDueOn < today)
      changes.set(tx.billDueOn, skipOf(tx, bill));
  return changes;
}
