import { type CalendarDay, isCalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  isInvestmentMove,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { splitScheduled } from "@/lib/ledgers/scheduled";
import type { SpendLedger } from "@/lib/ledgers/spend-outcome";
import {
  calculateLedgerBalance,
  groupLedgerDays,
} from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** A ledger as it stands, with the deposit to change or delete in it. */
export interface DepositLedger extends SpendLedger {
  /** The day transactions have posted by; a later one is scheduled. */
  postedThrough: CalendarDay;
}

export interface DepositChangeInput {
  ledger: DepositLedger;
  /** The deposit being edited or deleted. */
  depositId: string;
  /** Its new amount and date, or undefined for a deposit being deleted. */
  change?: { amount: number; date: CalendarDay };
}

/**
 * Whether `tx` is a deposit of the ledger's own, not one side of a transfer
 * (which is never changed on its own) or an investment move: the kind whose
 * edit or delete is checked against the Ledger's cash (#1264).
 */
export function isPlainDeposit(
  tx: Pick<BudgetLedgerTransaction, "kind" | "transferId" | "type">,
): boolean {
  return (
    tx.type === BudgetLedgerTransactionType.Deposit &&
    tx.transferId === undefined &&
    !isInvestmentMove(tx)
  );
}

/**
 * The lowest the ledger's cash goes from today on, in whole cents: what it
 * holds today, then after each later day a scheduled transaction settles on.
 * Cash only drops on a day something is spent, so these are every low point.
 */
function lowestCashCents({ ledger, posted, scheduled }: SpendLedger): number {
  let balance = calculateLedgerBalance({ ledger, transactions: posted });
  let lowest = dollarsToWholeCents(balance.cashBalance);
  for (const day of groupLedgerDays(scheduled)) {
    balance = calculateLedgerBalance({
      ledger,
      startingCashBalance: balance.cashBalance,
      startingInvestmentBalance: balance.investmentBalance,
      transactions: day.transactions,
    });
    lowest = Math.min(lowest, dollarsToWholeCents(balance.cashBalance));
  }
  return lowest;
}

/**
 * How far below zero changing or deleting a deposit takes the Ledger's cash
 * (#1264), or zero when it doesn't take it lower and below zero, as
 * `spendOutcome` says of a spend. The ledger is replayed as it stands and
 * again without the deposit, then with its new amount on its new day, and
 * the lowest each reaches from today on is compared: a lowered deposit, or
 * one moved past a spend it funded, can leave a later scheduled spend short
 * too. A cleared date or amount changes nothing yet. Worked in whole cents.
 */
export function depositChangeBelowZero({
  ledger,
  depositId,
  change,
}: DepositChangeInput): number {
  const all = [...ledger.posted, ...ledger.scheduled];
  const deposit = all.find((tx) => tx.id === depositId);
  if (deposit === undefined) return 0;
  const cents = change === undefined ? 0 : dollarsToWholeCents(change.amount);
  // A blank or zero amount is still being typed, and the form says so.
  if (change !== undefined && (!(cents > 0) || !isCalendarDay(change.date)))
    return 0;
  const others = all.filter((tx) => tx.id !== depositId);
  const changed =
    change === undefined
      ? others
      : [...others, { ...deposit, amount: cents / 100, date: change.date }];
  const before = lowestCashCents(ledger);
  const after = lowestCashCents({
    ledger: ledger.ledger,
    ...splitScheduled(changed, ledger.postedThrough),
  });
  return after < 0 && after < before ? -after / 100 : 0;
}
