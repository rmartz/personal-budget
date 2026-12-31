import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface ScheduledAfterBuysInput {
  /** The month's buys less its sales. */
  alreadyInvestedThisMonth: number;
  holdingsTotal: number;
  /** What the Ledgers have invested once their month's trades are made. */
  ledgerInvested: number;
  ledgerTarget: number;
  scheduledDeposits?: number;
  /** The part of `scheduledDeposits` that is to invest. */
  scheduledToInvest?: number;
}

/**
 * What is scheduled for the Ledgers, less what the user has already bought
 * for it (#1359): that cash is gone from the accounts, so it isn't taken off
 * twice. Only buys beyond the Ledgers' own trades count, and only as far as
 * they left the holdings ahead of the Ledgers.
 */
export function scheduledAfterBuys({
  alreadyInvestedThisMonth,
  holdingsTotal,
  ledgerInvested,
  ledgerTarget,
  scheduledDeposits = 0,
  scheduledToInvest = 0,
}: ScheduledAfterBuysInput) {
  const bought = Math.max(
    0,
    Math.min(
      scheduledToInvest,
      alreadyInvestedThisMonth - Math.max(0, ledgerTarget),
      holdingsTotal - ledgerInvested,
    ),
  );
  return {
    scheduledDeposits: Math.max(0, toCents(scheduledDeposits - bought)),
    scheduledToInvest: toCents(scheduledToInvest - bought),
  };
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
 * never takes more than there is: the rest is `notCovered`. The Ledgers'
 * money not invested (#1368) isn't unallocated either.
 */
export function unallocatedAfterDeposits({
  notInvested = 0,
  outsideLedgers,
  scheduledDeposits = 0,
}: {
  /** `TradeBreakdown.notInvested`, at most what the deposits and nearby Bills leave. */
  notInvested?: number;
  outsideLedgers: number;
  scheduledDeposits?: number;
}): Pick<ReconciliationResult, "scheduledDeposits" | "unallocatedCash"> {
  const amount = toCents(scheduledDeposits);
  return amount > 0
    ? {
        scheduledDeposits: {
          amount,
          notCovered: Math.max(0, toCents(amount - outsideLedgers)),
        },
        unallocatedCash: Math.max(
          0,
          toCents(outsideLedgers - amount - notInvested),
        ),
      }
    : {
        unallocatedCash:
          notInvested > 0
            ? toCents(outsideLedgers - notInvested)
            : outsideLedgers,
      };
}
