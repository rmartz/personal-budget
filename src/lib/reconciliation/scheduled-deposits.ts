import {
  type BudgetLedgerTransaction,
  isPlainDeposit,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

type DepositFields = Pick<
  BudgetLedgerTransaction,
  "kind" | "transferId" | "type"
>;

/**
 * Whether a deposit waits for newer balances once its date has come (#1359):
 * an ordinary or one-off one, which income still has to pay for. A starting
 * balance is money the user already had, and an investment move brings none
 * in, so those count from their own date.
 */
export function waitsForBalances(tx: DepositFields): boolean {
  return isPlainDeposit(tx) && tx.kind !== "startingBalance";
}

/**
 * Whether a transaction dated from a waiting deposit on waits with it: the
 * later deposits, and both halves of a transfer between Ledgers, which may
 * move the very money that hasn't arrived.
 */
export function waitsWithDeposits(tx: DepositFields): boolean {
  return waitsForBalances(tx) || tx.transferId !== undefined;
}

/**
 * The most a trade can buy: the cash left over less what is scheduled for the
 * Ledgers (#1359), down to nothing. Cash already short stays short by as much,
 * so what is scheduled never adds to a sale.
 */
export function affordableBuy(
  freeCash: number,
  scheduledDeposits: number,
): number {
  return freeCash <= 0
    ? freeCash
    : Math.max(0, toCents(freeCash - scheduledDeposits));
}

/**
 * The unallocated cash, and what is scheduled for the Ledgers when anything is
 * (#1359). It comes out of the cash no Ledger holds yet (`outsideLedgers`) and
 * never takes more than there is: income has to bring the rest.
 */
export function unallocatedAfterDeposits({
  outsideLedgers,
  scheduledDeposits = 0,
}: {
  outsideLedgers: number;
  scheduledDeposits?: number;
}): Pick<ReconciliationResult, "scheduledDeposits" | "unallocatedCash"> {
  const amount = toCents(scheduledDeposits);
  return amount > 0
    ? {
        scheduledDeposits: {
          amount,
          stillToCome: Math.max(0, toCents(amount - outsideLedgers)),
        },
        unallocatedCash: Math.max(0, toCents(outsideLedgers - amount)),
      }
    : { unallocatedCash: outsideLedgers };
}
