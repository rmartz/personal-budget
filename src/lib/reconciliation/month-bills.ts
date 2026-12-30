import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  type CountedBills,
  heldPayments,
  holdingAccountId,
  type PlacedBillPayment,
} from "@/lib/reconciliation/counted-bills";
import { toCents } from "@/lib/reconciliation/to-cents";

/** The paid Bills an account's balance must be entered after. */
export interface MarkedPaidBills {
  amount: number;
  /** The balance is from before they were marked paid (#1384). */
  isBalanceOutdated: boolean;
}

/**
 * The paid Bills each account's balance must be entered after, by account id:
 * those marked paid since it was entered (#1384), or else those that only the
 * user's mark counts as paid (#1352), as it may have been entered before them.
 * An account with none isn't listed. One out of date leaves out what was marked
 * before the day was kept (`true`): whether its balance is without that isn't
 * known.
 */
export function markedPaidByAccount(
  bills: readonly MonthBill[],
): Record<string, MarkedPaidBills> {
  const payments = paymentsOf(bills);
  const marked = payments.filter(
    ({ isPaid, isPaidByEntryDay, outdatedAccountId }) =>
      isPaid && !isPaidByEntryDay && outdatedAccountId === undefined,
  );
  const outdated = payments.flatMap(({ amount, outdatedAccountId }) =>
    outdatedAccountId === undefined
      ? []
      : [{ accountId: outdatedAccountId, amount }],
  );
  return {
    ...toMarkedPaidBills(sumByAccount(marked), false),
    ...toMarkedPaidBills(sumByAccount(outdated), true),
  };
}

function toMarkedPaidBills(
  amounts: Record<string, number>,
  isBalanceOutdated: boolean,
): Record<string, MarkedPaidBills> {
  return Object.fromEntries(
    Object.entries(amounts).map(([id, amount]) => [
      id,
      { amount, isBalanceOutdated },
    ]),
  );
}

/** What Everyday holds for each account's Bills, by account id. */
export function heldByAccount(
  bills: readonly MonthBill[],
): Record<string, number> {
  return sumByAccount(
    heldPayments({ payments: paymentsOf(bills) }).map((payment) => ({
      accountId: holdingAccountId(payment),
      amount: payment.amount,
    })),
  );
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
