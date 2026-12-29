/** What the Bills page and a Bill's own page show (#1291, design section 6). */
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { CalendarDay } from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

/** One Bill of any Ledger, with its funding and what its row shows. */
export interface BillEntry {
  bill: FundedBudget;
  facts: BillRowFacts;
  ledgerName: string;
}

/** One payment of a Bill, as its Ledger has it. */
export interface BillPaymentRecord {
  amount: number;
  date: CalendarDay;
  /** Its amount is the Bill's estimate: a varying Bill's, not yet edited. */
  estimated: boolean;
  /** The payment's transaction id. */
  id: string;
  /** It is dated by the day the read counts through; if not, it is to come. */
  isPosted: boolean;
}

/** A Bill with every payment its Ledger has of it, latest first. */
export interface BillHistory extends BillEntry {
  payments: BillPaymentRecord[];
}

/** What names an account or card to pay it: a Bill's name and its choice. */
export interface BillPaidFrom {
  cardId?: string;
  id: string;
  name: string;
  payingAccountId?: string;
}

/** Each Bill's name and what it is paid from. */
export function billsPaidFrom(entries: readonly BillEntry[]): BillPaidFrom[] {
  return entries.map(({ bill: { bill, id, name } }) => ({
    id,
    name,
    ...(bill?.cardId !== undefined ? { cardId: bill.cardId } : {}),
    ...(bill?.payingAccountId !== undefined
      ? { payingAccountId: bill.payingAccountId }
      : {}),
  }));
}
