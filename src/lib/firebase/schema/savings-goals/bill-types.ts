import type { CalendarDay } from "@/lib/calendar-day";

/**
 * What makes a Budget a Bill (#1291): a Budget record that writes its own
 * Ledger Expense on each due day of its cadence (`writeDueBills`).
 */
export interface SavingsGoalBill {
  /** The amount is the same every time, so a payment is never estimated. */
  isFixed?: true;
  /** The first due day whose payment hasn't been written yet. */
  nextDueOn: CalendarDay;
  /** The Everyday account that pays it; never set with `cardId`. */
  payingAccountId?: string;
  /** The credit card it is charged to; never set with `payingAccountId`. */
  cardId?: string;
}

/** What a skipped payment was beyond its amount and day, to restore it from. */
export interface SkippedPayment {
  description: string;
  /** Its amount was the Bill's estimate. */
  estimated?: true;
  /** The user had changed it, so restored it wouldn't follow the Bill. */
  isEdited?: true;
  notes?: string;
}

/**
 * One payment of a Bill as the user left it on some day (#1404): at its own
 * amount and day, `skipped` when it won't be made, or back to what the Bill
 * says for it.
 */
export type BillPaymentChange =
  | { followsBill: true }
  | { amount: number; date: CalendarDay; skipped?: SkippedPayment };

/** One payment's changes, by the day each was made. */
export type BillPaymentHistory = Record<CalendarDay, BillPaymentChange>;
