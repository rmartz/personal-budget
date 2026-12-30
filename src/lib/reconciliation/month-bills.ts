import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  CountedBills,
  PlacedBillPayment,
} from "@/lib/reconciliation/counted-bills";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * What each account has already paid of the month's Bills: its payments
 * marked paid (#1352), by account id. An account with none isn't listed.
 */
export function paidByAccount(
  bills: readonly MonthBill[],
): Record<string, number> {
  const paid = bills
    .flatMap(({ payments }) => payments)
    .filter(({ isPaid }) => isPaid);
  return Object.fromEntries(
    [...Map.groupBy(paid, ({ accountId }) => accountId)].map(
      ([accountId, own]) => [
        accountId,
        toCents(own.reduce((sum, { amount }) => sum + amount, 0)),
      ],
    ),
  );
}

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
