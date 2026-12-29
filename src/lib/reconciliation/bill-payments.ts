import { isPaymentOf } from "@/lib/bills/bill-row";
import {
  type CalendarDay,
  firstCalendarDayOfMonth,
  lastCalendarDayOfIsoMonth,
  shiftIsoMonth,
} from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

/**
 * A Bill's payment as Reconcile reads it (#1291): a Ledger Expense that
 * `writeDueBills` wrote, with what its Bill says today about how it is paid.
 * One charged to a card is never among them: before the charge its money is
 * Ledger cash, and after it the card's entered balances cover it.
 */
export interface LedgerBillPayment {
  amount: number;
  billId: string;
  /** The day it posts, which the user can change. */
  date: CalendarDay;
  /** Its amount is the Bill's estimate: a varying Bill's, not yet edited. */
  estimated: boolean;
  /** The payment's transaction id. */
  id: string;
  /** The Bill is the same every time, so /reconcile shows no input for it. */
  isFixed: boolean;
  /**
   * The month's Ledger figures already count it (`isInMonthFigures`). Until
   * they do its money is still in the Ledger's cash.
   */
  isPosted: boolean;
  ledgerId: string;
  ledgerName: string;
  /** The Bill was deleted, so it has no page left to edit it on. */
  isBillDeleted: boolean;
  /** The Bill's name. */
  name: string;
  /** The Everyday account the Bill names, if any. */
  payingAccountId?: string;
  /**
   * The amount from before the edits now on /reconcile, set until every one is
   * saved, so that neither typing nor a save moves a row (`withBillAmounts`).
   */
  amountBeforeEdits?: number;
  /** How far an edit not read back yet puts `amount` above the stored one. */
  unsavedChange?: number;
}

export interface LedgerBillPaymentsInput {
  cards: readonly Pick<CreditCard, "id">[];
  /** Every Ledger's records, deleted Bills included. */
  goals: readonly BudgetLedgerSavingsGoal[];
  /** Whether the month's Ledger figures count the transaction. */
  isPosted: (tx: Pick<BudgetLedgerTransaction, "date">) => boolean;
  ledgers: readonly { id: string; name: string }[];
  /** `YYYY-MM` */
  month: string;
  transactions: readonly BudgetLedgerTransaction[];
}

/**
 * The Bill payments that a balance entered for `month` could count: those
 * dated from the month before it, for a balance entered ahead, through two
 * months after, for one entered as late as the next month. A deleted Bill's
 * payments that posted stay, since the account paid them. A Bill charged to a
 * card that no longer exists counts as charged to none.
 */
export function ledgerBillPayments({
  cards,
  goals,
  isPosted,
  ledgers,
  month,
  transactions,
}: LedgerBillPaymentsInput): LedgerBillPayment[] {
  const from = firstCalendarDayOfMonth(shiftIsoMonth(month, -1));
  const to = lastCalendarDayOfIsoMonth(shiftIsoMonth(month, 2));
  return transactions.flatMap((tx): LedgerBillPayment[] => {
    const billId = tx.goalId;
    const ledger = ledgers.find(({ id }) => id === tx.ledgerId);
    if (
      billId === undefined ||
      ledger === undefined ||
      !isPaymentOf(tx, billId) ||
      tx.date < from ||
      tx.date > to
    ) {
      return [];
    }
    const record = goals.find(
      ({ id, ledgerId }) => id === billId && ledgerId === tx.ledgerId,
    );
    const bill = record?.bill;
    if (cards.some(({ id }) => id === bill?.cardId)) return [];
    return [
      {
        amount: tx.amount,
        billId,
        date: tx.date,
        estimated: tx.estimated === true,
        id: tx.id,
        isBillDeleted: record?.deletedAt !== undefined,
        isFixed: bill?.isFixed === true,
        isPosted: isPosted(tx),
        ledgerId: ledger.id,
        ledgerName: ledger.name,
        name: record?.name ?? tx.description,
        ...(bill?.payingAccountId !== undefined
          ? { payingAccountId: bill.payingAccountId }
          : {}),
      },
    ];
  });
}
