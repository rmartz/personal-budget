import type { LedgerBillPayment } from "@/lib/reconciliation/bill-payments";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";

/** What a month's reconciliation takes from the ledgers, as one read. */
export interface LedgersInMonth {
  /** The month's Bill payments that Everyday holds (`ledgerBillPayments`, #1291). */
  billPayments: LedgerBillPayment[];
  ledgers: LedgerMonthFigures[];
}
