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

/** The month's Bills as /reconcile lists them, by first due date (#1291). */
export function monthBills(
  { payments, primaryAccountId }: CountedBills,
  accounts: readonly Pick<ReconciliationAccount, "id" | "name">[],
): MonthBill[] {
  // The payments come by date, so each Bill takes its first one's place.
  // Which account is Primary never changes the order.
  return [...Map.groupBy(payments, ({ billId }) => billId).values()].flatMap(
    (own) => {
      const [first] = own;
      if (first === undefined) return [];
      const paidFrom =
        first.accountId === primaryAccountId
          ? undefined
          : accounts.find(({ id }) => id === first.accountId)?.name;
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
}
