import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { BillWindow } from "@/lib/reconciliation/bill-window";
import type {
  CountedBillPayment,
  CountedBills,
} from "@/lib/reconciliation/counted-bills";

/** An account's counted Bill payments, as /reconcile lists them. */
export interface AccountBills {
  accountId: string;
  accountName: string;
  /** By date; empty when the account's Bills have none due in its window. */
  payments: CountedBillPayment[];
  window: BillWindow;
}

/** The counted payments by the account that keeps the cash for them. */
export function billsByAccount(
  { payments, windows }: CountedBills,
  accounts: readonly Pick<ReconciliationAccount, "id" | "name">[],
): AccountBills[] {
  return windows.flatMap(({ accountId, from, to }) => {
    const account = accounts.find(({ id }) => id === accountId);
    return account === undefined
      ? []
      : [
          {
            accountId,
            accountName: account.name,
            payments: payments.filter((p) => p.accountId === accountId),
            window: { from, to },
          },
        ];
  });
}
