import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  type CountedBills,
  heldPayments,
  type PlacedBillPayment,
} from "@/lib/reconciliation/counted-bills";
import { toCents } from "@/lib/reconciliation/to-cents";

/** The paid Bills an account's balance must be entered after. */
export interface MarkedPaidBills {
  amount: number;
  /** The balance is from before one was marked paid (#1384). */
  isBalanceOutdated: boolean;
}

/**
 * What each account paid of the Bills that its entry day doesn't show are out
 * of its balance, by account id: those only the user's mark counts as paid
 * (#1352), and those marked since it was entered (#1384). An account with none
 * isn't listed.
 */
export function markedPaidByAccount(
  bills: readonly MonthBill[],
): Record<string, MarkedPaidBills> {
  const marked = paymentsOf(bills).filter(
    ({ isBalanceOutdated, isPaid, isPaidByEntryDay }) =>
      isPaid && (isBalanceOutdated || !isPaidByEntryDay),
  );
  return Object.fromEntries(
    Object.entries(sumByAccount(marked)).map(([id, amount]) => [
      id,
      {
        amount,
        isBalanceOutdated: marked.some(
          ({ accountId, isBalanceOutdated }) =>
            accountId === id && isBalanceOutdated,
        ),
      },
    ]),
  );
}

/** What Everyday holds for each account's Bills, by account id. */
export function heldByAccount(
  bills: readonly MonthBill[],
): Record<string, number> {
  return sumByAccount(heldPayments({ payments: paymentsOf(bills) }));
}

function paymentsOf(bills: readonly MonthBill[]): PlacedBillPayment[] {
  return bills.flatMap(({ payments }) => payments);
}

/** Amounts added up by the account they are on, in whole cents. */
export function sumByAccount(
  amounts: readonly { accountId: string; amount: number }[],
): Record<string, number> {
  return Object.fromEntries(
    [...Map.groupBy(amounts, ({ accountId }) => accountId)].map(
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
