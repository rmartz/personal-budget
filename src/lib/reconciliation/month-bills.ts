import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";

/** One due date of a Bill, as /reconcile lists it. */
export interface MonthBillPayment extends LedgerBillPayment {
  /**
   * Dated before its account's balance was entered, so that balance already
   * reflects it and the month doesn't count it again.
   */
  isInBalance: boolean;
}

/** A Bill and its payments in one month, by date. */
export interface MonthBill {
  /** The account that pays it, unless that is the Primary account. */
  accountName?: string;
  billId: string;
  isBillDeleted: boolean;
  ledgerName: string;
  name: string;
  payments: MonthBillPayment[];
}
