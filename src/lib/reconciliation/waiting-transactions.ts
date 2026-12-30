import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  isInvestmentMove,
  isPlainDeposit,
} from "@/lib/firebase/schema/budget-ledger-transactions";

const { Deposit, Expense } = BudgetLedgerTransactionType;

/**
 * Whether a deposit waits for newer balances once its date has come (#1359):
 * an ordinary or one-off one, which income still has to pay for. A starting
 * balance is money the user already had, and an investment move brings none
 * in, so those count from their own date.
 */
export function waitsForBalances(
  tx: Pick<BudgetLedgerTransaction, "kind" | "transferId" | "type">,
): boolean {
  return isPlainDeposit(tx) && tx.kind !== "startingBalance";
}

export interface WaitingTransactionsInput {
  /**
   * The balances were entered before this day, the date of a deposit they
   * can't include. Without it only what hasn't posted waits.
   */
  depositsBefore?: CalendarDay;
  /** Whether a transaction has posted (`isInMonthFigures`). */
  isPosted: (tx: BudgetLedgerTransaction) => boolean;
  /** Every Ledger's transactions dated by the month's end. */
  transactions: BudgetLedgerTransaction[];
}

/**
 * The month's deposits the Ledgers' figures leave out for now, and the
 * transfers between Ledgers that wait with them. Such a transfer moves money
 * that hasn't arrived: without the deposits, it takes more than its Ledger
 * holds that day. Whether one waits never depends on what day it is viewed.
 */
export function waitingTransactions({
  depositsBefore,
  isPosted,
  transactions,
}: WaitingTransactionsInput): Set<BudgetLedgerTransaction> {
  const waiting = new Set(
    transactions.filter(
      (tx) =>
        isPlainDeposit(tx) &&
        (!isPosted(tx) ||
          (depositsBefore !== undefined &&
            tx.date >= depositsBefore &&
            waitsForBalances(tx))),
    ),
  );
  if (waiting.size === 0) return waiting;
  const transfersOut = transactions
    .filter((tx) => tx.transferId !== undefined && tx.type === Expense)
    .toSorted((a, b) => a.date.localeCompare(b.date));
  for (const out of transfersOut) {
    const byThen = transactions.filter(
      (tx) => tx.ledgerId === out.ledgerId && tx.date <= out.date,
    );
    const held = byThen
      .filter((tx) => !waiting.has(tx))
      .reduce((sum, tx) => sum + changeOf(tx), 0);
    if (held < 0 && byThen.some((tx) => tx.type === Deposit && waiting.has(tx)))
      transactions
        .filter(({ transferId }) => transferId === out.transferId)
        .forEach((half) => waiting.add(half));
  }
  return waiting;
}

/** How a transaction changes what its Ledger holds, in cash and investments. */
function changeOf(tx: BudgetLedgerTransaction): number {
  if (isInvestmentMove(tx)) return 0;
  return tx.type === Deposit ? tx.amount : -tx.amount;
}
