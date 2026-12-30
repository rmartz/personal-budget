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

/** What an account holds for Bills, as /reconcile says it. */
export interface NamedBillHold {
  accountId: string;
  accountName: string;
  amount: number;
  /** `YYYY-MM`: the month whose Bills it holds for. */
  month: string;
}

/** The Bills /reconcile lists for a month, each list by first due date. */
export interface MonthBills {
  /** Every payment dated in the month. */
  bills: MonthBill[];
  /** What each account that pays a Bill in either month holds. */
  holds: NamedBillHold[];
  /** Every payment dated in the month after it. */
  upcoming: MonthBill[];
}

/** The month's Bills, the next month's, and what is held for them (#1291). */
export function monthBills(
  { holds, placed, primaryAccountId }: CountedBills,
  accounts: readonly Pick<ReconciliationAccount, "id" | "name">[],
  month: string,
): MonthBills {
  const nameOf = (accountId: string) =>
    accounts.find(({ id }) => id === accountId)?.name;
  // The payments come by date, so each Bill takes its first one's place.
  // Which account is Primary never changes the order.
  const byBill = (payments: readonly PlacedBillPayment[]): MonthBill[] =>
    [...Map.groupBy(payments, ({ billId }) => billId).values()].flatMap(
      (own) => {
        const [first] = own;
        if (first === undefined) return [];
        const paidFrom =
          first.accountId === primaryAccountId
            ? undefined
            : nameOf(first.accountId);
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
  const isInMonth = ({ date }: PlacedBillPayment) =>
    calendarDayMonth(date) === month;
  return {
    bills: byBill(placed.filter(isInMonth)),
    holds: holds.map(({ accountId, amount, month: heldMonth }) => ({
      accountId,
      accountName: nameOf(accountId) ?? "",
      amount,
      month: heldMonth,
    })),
    upcoming: byBill(placed.filter((payment) => !isInMonth(payment))),
  };
}
