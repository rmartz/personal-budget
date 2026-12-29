import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { isPosted } from "@/lib/ledgers/scheduled";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** A ledger a change is checked against: its caps and its transactions. */
export interface CheckedLedger {
  ledger: LedgerCashCaps;
  /** Its transactions dated by `postedThrough`, which its balance counts. */
  posted: BudgetLedgerTransaction[];
  /** The day transactions have posted by; a later one is scheduled. */
  postedThrough: CalendarDay;
  /** Its transactions dated later, which count from their dates (#1157). */
  scheduled: BudgetLedgerTransaction[];
}

export interface CashTakenBelowZeroInput {
  ledger: LedgerCashCaps;
  postedThrough: CalendarDay;
  /** All of the ledger's transactions as they stand. */
  before: BudgetLedgerTransaction[];
  /** All of them once the change is saved. */
  after: BudgetLedgerTransaction[];
}

/** The ledger's cash at the end of `day`, in whole cents. */
function cashOn(
  ledger: LedgerCashCaps,
  transactions: BudgetLedgerTransaction[],
  day: CalendarDay,
): number {
  return dollarsToWholeCents(
    calculateLedgerBalance({
      ledger,
      transactions: transactions.filter((tx) => tx.date <= day),
    }).cashBalance,
  );
}

/**
 * How far below zero a change takes a Ledger's cash, in dollars, or zero when
 * it takes no day both lower and below zero: the one test behind every
 * warning of it, for a spend (`spendOutcome`, #1298) and for a deposit's
 * change (`depositChangeBelowZero`, #1264). The ledger before and after the
 * change is compared day by day from today on: today, then each later day a
 * scheduled transaction in either settles on, since cash only changes then.
 * The figure is the deepest day the change takes below zero, even one well
 * after it or with a deeper low elsewhere that it doesn't touch. Days before
 * today are history, which isn't checked.
 */
export function cashTakenBelowZero({
  ledger,
  postedThrough,
  before,
  after,
}: CashTakenBelowZeroInput): number {
  const later = [...before, ...after]
    .map((tx) => tx.date)
    .filter((date) => !isPosted({ date }, postedThrough));
  const shortfalls = [...new Set([postedThrough, ...later])].map((day) => {
    const cash = cashOn(ledger, after, day);
    return cash < 0 && cash < cashOn(ledger, before, day) ? -cash : 0;
  });
  return Math.max(...shortfalls) / 100;
}
