import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  isPlainDeposit,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * Whether a deposit waits for newer balances once its date has come (#1359):
 * an ordinary or one-off one, which income still has to pay for. A starting
 * balance is money the user already had, and a goal transfer or investment
 * move brings none in, so those count from their own date.
 */
export function waitsForBalances(
  tx: Pick<BudgetLedgerTransaction, "kind" | "transferId" | "type">,
): boolean {
  return isPlainDeposit(tx) && tx.kind !== "startingBalance";
}

export interface ScheduledDepositsInput {
  /** The first calendar day after the month; exclusive. */
  end: CalendarDay;
  /** Whether the month's Ledger figures already count a transaction. */
  isCounted: (tx: BudgetLedgerTransaction) => boolean;
  ledgers: (LedgerCashCaps & { id: string })[];
  /** Every Ledger's transactions. */
  transactions: BudgetLedgerTransaction[];
}

/**
 * What the deposits a month's Ledger figures don't count yet will take out of
 * the accounts' cash by the month's end (#1359): how much more the Ledgers
 * hold, in cash or to invest, once they land. What only brings an overspent
 * Ledger back to $0 isn't in it, since that cash has already been spent, and
 * neither is the part of a starting balance that came in invested.
 */
export function scheduledDepositTotal({
  end,
  isCounted,
  ledgers,
  transactions,
}: ScheduledDepositsInput): number {
  const scheduled = transactions.filter(
    (tx) => tx.date < end && isPlainDeposit(tx) && !isCounted(tx),
  );
  return toCents(
    ledgers.reduce((sum, ledger) => {
      const own = scheduled.filter((tx) => tx.ledgerId === ledger.id);
      if (own.length === 0) return sum;
      const counted = transactions.filter(
        (tx) => tx.ledgerId === ledger.id && isCounted(tx),
      );
      const arrivedInvested = own.reduce(
        (total, tx) => total + startingInvestedOf(tx),
        0,
      );
      const added =
        heldBy(ledger, [...counted, ...own]) -
        heldBy(ledger, counted) -
        arrivedInvested;
      return sum + Math.max(0, added);
    }, 0),
  );
}

/** What a Ledger keeps: its cash, none when overspent, and what it invests. */
function heldBy(
  ledger: LedgerCashCaps,
  transactions: BudgetLedgerTransaction[],
): number {
  const { cashBalance, investmentBalance } = calculateLedgerBalance({
    ledger,
    transactions,
  });
  return Math.max(0, cashBalance) + investmentBalance;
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
