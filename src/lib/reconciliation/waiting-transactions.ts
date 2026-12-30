import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  isInvestmentMove,
  isPlainDeposit,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { toCents } from "@/lib/reconciliation/to-cents";

const { Deposit, Expense } = BudgetLedgerTransactionType;

/**
 * Whether a deposit waits for newer balances once its date has come (#1359):
 * an ordinary or one-off one, whose money the balances don't show yet. A starting
 * balance is money the user already had, and an investment move brings none
 * in, so those count from their own date.
 */
export function waitsForBalances(
  tx: Pick<BudgetLedgerTransaction, "kind" | "transferId" | "type">,
): boolean {
  return isPlainDeposit(tx) && tx.kind !== "startingBalance";
}

export interface SplitWaitingInput {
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
 * The month's transactions the Ledgers' figures count now, and those that
 * wait: the deposits left out for now, and what transfers between Ledgers
 * move of their money. A transfer is split when only part of it waits, so the
 * part its Ledger already holds counts from its own date.
 */
export function splitWaiting({
  depositsBefore,
  isPosted,
  transactions,
}: SplitWaitingInput): {
  counted: BudgetLedgerTransaction[];
  waiting: BudgetLedgerTransaction[];
} {
  const deposits = new Set(
    transactions.filter(
      (tx) =>
        isPlainDeposit(tx) &&
        (!isPosted(tx) ||
          (depositsBefore !== undefined &&
            tx.date >= depositsBefore &&
            waitsForBalances(tx))),
    ),
  );
  const moved = waitingTransfers(transactions, deposits);
  const waitingPart = (tx: BudgetLedgerTransaction) =>
    deposits.has(tx) ? tx.amount : (moved.get(tx.transferId ?? "") ?? 0);
  const part = (tx: BudgetLedgerTransaction, amount: number) =>
    amount === tx.amount ? [tx] : amount > 0 ? [{ ...tx, amount }] : [];
  return {
    counted: transactions
      .filter((tx) => isPosted(tx) && !deposits.has(tx))
      .flatMap((tx) => part(tx, toCents(tx.amount - waitingPart(tx)))),
    waiting: transactions.flatMap((tx) =>
      waitingPart(tx) > 0 ? part(tx, waitingPart(tx)) : [],
    ),
  };
}

/**
 * How much of each transfer waits, by its `transferId`: what it takes beyond
 * the money its Ledger holds that day, as far as money still to arrive there
 * covers it. A transfer that waits can make a later one, or one the same day,
 * wait too, so this repeats until nothing more does.
 */
function waitingTransfers(
  transactions: BudgetLedgerTransaction[],
  deposits: ReadonlySet<BudgetLedgerTransaction>,
): Map<string, number> {
  const moved = new Map<string, number>();
  if (deposits.size === 0) return moved;
  const transfersOut = transactions
    .filter((tx) => tx.transferId !== undefined && tx.type === Expense)
    .toSorted((a, b) => a.date.localeCompare(b.date));
  const waitingChange = (tx: BudgetLedgerTransaction) =>
    deposits.has(tx)
      ? tx.amount
      : Math.sign(changeOf(tx)) * (moved.get(tx.transferId ?? "") ?? 0);
  let settled = false;
  while (!settled) {
    settled = true;
    for (const out of transfersOut) {
      const { transferId = "" } = out;
      const before = moved.get(transferId) ?? 0;
      const byThen = transactions.filter(
        (tx) => tx.ledgerId === out.ledgerId && tx.date <= out.date,
      );
      const sum = (amountOf: (tx: BudgetLedgerTransaction) => number) =>
        toCents(byThen.reduce((total, tx) => total + amountOf(tx), 0));
      const toArrive = sum(waitingChange) + before;
      const held = sum((tx) => changeOf(tx) - waitingChange(tx)) - before;
      const waits = Math.max(
        before,
        toCents(Math.min(out.amount, -held, toArrive)),
      );
      if (waits > before) {
        moved.set(transferId, waits);
        settled = false;
      }
    }
  }
  return moved;
}

/** How a transaction changes what its Ledger holds, in cash and investments. */
function changeOf(tx: BudgetLedgerTransaction): number {
  if (isInvestmentMove(tx)) return 0;
  return tx.type === Deposit ? tx.amount : -tx.amount;
}
