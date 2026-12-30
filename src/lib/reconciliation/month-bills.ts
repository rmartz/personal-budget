import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  type CountedBills,
  heldPayments,
  type PlacedBillPayment,
} from "@/lib/reconciliation/counted-bills";
import type {
  NearbyBills,
  NearbyHold,
} from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * What each account paid of the Bills that only the user's mark counts as paid
 * (#1352), by account id: its balance may have been entered before them. An
 * account with none isn't listed.
 */
export function markedPaidByAccount(
  bills: readonly MonthBill[],
): Record<string, number> {
  return sumByAccount(
    paymentsOf(bills).filter(
      ({ isPaid, isPaidByEntryDay }) => isPaid && !isPaidByEntryDay,
    ),
  );
}

/**
 * What Everyday holds for each account's Bills, by account id: the month's own
 * in full, and those due just outside it as far as `held` says (#1360).
 */
export function heldByAccount(
  bills: readonly MonthBill[],
  nearbyBills: readonly MonthBill[] = [],
  held: Record<string, NearbyHold> = {},
): Record<string, number> {
  return sumByAccount([
    ...heldPayments({ payments: paymentsOf(bills) }),
    ...heldPayments({ payments: paymentsOf(nearbyBills) }).map((payment) => ({
      ...payment,
      amount: held[payment.id]?.amount ?? payment.amount,
    })),
  ]);
}

/** What the plan holds for each nearby payment, by its id (#1360). */
export function nearbyHeldById(
  nearbyBills: NearbyBills | undefined,
): Record<string, NearbyHold> {
  return Object.fromEntries(
    (nearbyBills?.held ?? []).map((hold) => [hold.id, hold]),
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
  {
    payments,
    primaryAccountId,
  }: Pick<CountedBills, "payments"> & { primaryAccountId?: string | undefined },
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

/** The month's Bills, and those due just outside it (#1360), as listed. */
export function listedBills(
  { nearby, payments, primaryAccountId }: CountedBills,
  accounts: readonly Pick<ReconciliationAccount, "id" | "name">[],
): { bills: MonthBill[]; nearbyBills: MonthBill[] } {
  return {
    bills: monthBills({ payments, primaryAccountId }, accounts),
    nearbyBills: monthBills({ payments: nearby, primaryAccountId }, accounts),
  };
}
