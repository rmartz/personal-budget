import { isPaymentOf } from "@/lib/bills/bill-row";
import {
  type CalendarDay,
  calendarDayInIsoMonth,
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
  ledgerId: string;
  ledgerName: string;
  /** The Bill was deleted, so it has no page left to edit it on. */
  isBillDeleted: boolean;
  /** The Bill's name. */
  name: string;
  /** The Everyday account the Bill names, if any. */
  payingAccountId?: string;
}

/** A Bill's payment due just outside the month, which it holds too (#1360). */
export interface NearbyBillPayment extends LedgerBillPayment {
  /** Whether it is due before the month starts or after it ends. */
  due: "after" | "before";
  /** It has posted, so the month's Ledger figures already count it as paid. */
  isInLedgerFigures: boolean;
}

/** How many days of the next month a month holds Bills for. */
export const NEARBY_DAYS_AFTER = 5;

/**
 * The last day whose Bills `month` holds: the next month's 5th, since a user
 * who reconciles once a month may not be back before then (#1360).
 */
export function lastNearbyDay(month: string): CalendarDay {
  return calendarDayInIsoMonth(shiftIsoMonth(month, 1), NEARBY_DAYS_AFTER);
}

export interface LedgerBillPaymentsInput {
  cards: readonly Pick<CreditCard, "id">[];
  /** Every Ledger's records, deleted Bills included. */
  goals: readonly BudgetLedgerSavingsGoal[];
  ledgers: readonly { id: string; name: string }[];
  /** `YYYY-MM` */
  month: string;
  transactions: readonly BudgetLedgerTransaction[];
}

/**
 * The Bill payments of `month`, its 1st through its last day, which Everyday
 * holds until they count as paid (`countedBills`). A deleted Bill's payments
 * that posted stay, since the account paid them. A Bill charged to a card that
 * no longer exists counts as charged to none.
 */
export function ledgerBillPayments(
  input: LedgerBillPaymentsInput,
): LedgerBillPayment[] {
  return paymentsBetween(
    input,
    firstCalendarDayOfMonth(input.month),
    lastCalendarDayOfIsoMonth(input.month),
  );
}

/**
 * The Bill payments due around `month` that it may hold too (#1360): those of
 * the next month's first days, and those of the month before, the earliest a
 * month's balances can be entered. `countedBills` keeps of the latter only those
 * due since the paying account's balance was entered.
 */
export function nearbyBillPayments(
  input: LedgerBillPaymentsInput,
  postedThrough: CalendarDay,
): NearbyBillPayment[] {
  const { month } = input;
  const monthBefore = shiftIsoMonth(month, -1);
  return [
    ...paymentsBetween(
      input,
      firstCalendarDayOfMonth(monthBefore),
      lastCalendarDayOfIsoMonth(monthBefore),
    ).map((payment) => ({
      ...payment,
      due: "before" as const,
      isInLedgerFigures: payment.date <= postedThrough,
    })),
    ...paymentsBetween(
      input,
      firstCalendarDayOfMonth(shiftIsoMonth(month, 1)),
      lastNearbyDay(month),
    ).map((payment) => ({
      ...payment,
      due: "after" as const,
      isInLedgerFigures: false,
    })),
  ];
}

/** The Bill payments dated `from` through `to`, card-charged ones left out. */
function paymentsBetween(
  { cards, goals, ledgers, transactions }: LedgerBillPaymentsInput,
  from: CalendarDay,
  to: CalendarDay,
): LedgerBillPayment[] {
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
