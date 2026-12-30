import { calendarDayMonth } from "@/lib/dates";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  CountedBills,
  PlacedBillPayment,
} from "@/lib/reconciliation/counted-bills";

/** A Bill and its payments in one month, by date. */
export interface MonthBill {
  /** The account that pays it, unless that is the Primary account. */
  accountName?: string;
  billId: string;
  isBillDeleted: boolean;
  ledgerName: string;
  name: string;
  payments: PlacedBillPayment[];
}

/** The Bills /reconcile lists for a month, each list by first due date. */
export interface MonthBills {
  /** Every payment dated in the month, counted or not. */
  bills: MonthBill[];
  /** Counted payments due before it, for a balance entered ahead of it. */
  earlier: MonthBill[];
  /** Counted payments due after it. */
  upcoming: MonthBill[];
}

export interface PaymentsByMonth {
  earlier: PlacedBillPayment[];
  /** Counted or not. */
  inMonth: PlacedBillPayment[];
  upcoming: PlacedBillPayment[];
}

/**
 * The payments dated in `month`, from its 1st through its last day, and
 * apart from them the counted ones of other months. /reconcile and the closed
 * month both list exactly these, so together they hold every counted payment.
 */
export function paymentsByMonth(
  placed: readonly PlacedBillPayment[],
  month: string,
): PaymentsByMonth {
  const counted = placed.filter(({ uncounted }) => uncounted === undefined);
  return {
    earlier: counted.filter(({ date }) => calendarDayMonth(date) < month),
    inMonth: placed.filter(({ date }) => calendarDayMonth(date) === month),
    upcoming: counted.filter(({ date }) => calendarDayMonth(date) > month),
  };
}

/** The month's Bills, and those of other months it counts (#1291). */
export function monthBills(
  { placed, primaryAccountId }: CountedBills,
  accounts: readonly Pick<ReconciliationAccount, "id" | "name">[],
  month: string,
): MonthBills {
  const { earlier, inMonth, upcoming } = paymentsByMonth(placed, month);
  const accountName = (accountId: string) =>
    accountId === primaryAccountId
      ? undefined
      : accounts.find(({ id }) => id === accountId)?.name;
  // The payments come by date, so each Bill takes its first one's place.
  // Which account is Primary never changes the order.
  const byBill = (payments: readonly PlacedBillPayment[]): MonthBill[] =>
    [...Map.groupBy(payments, ({ billId }) => billId).values()].flatMap(
      (own) => {
        const [first] = own;
        if (first === undefined) return [];
        const paidFrom = accountName(first.accountId);
        return [
          {
            billId: first.billId,
            isBillDeleted: first.isBillDeleted,
            ledgerName: first.ledgerName,
            name: first.name,
            payments: own,
            ...(paidFrom !== undefined ? { accountName: paidFrom } : {}),
          },
        ];
      },
    );
  return {
    bills: byBill(inMonth),
    earlier: byBill(earlier),
    upcoming: byBill(upcoming),
  };
}
