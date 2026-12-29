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

export interface LedgerChange {
  ledger: LedgerCashCaps;
  postedThrough: CalendarDay;
  /** All of the ledger's transactions as they stand. */
  before: BudgetLedgerTransaction[];
  /** All of them once the change is saved. */
  after: BudgetLedgerTransaction[];
}

/** A day a change takes below zero, with its cash in whole cents. */
export interface DayBelowZero {
  day: CalendarDay;
  /** The cash at its end as the ledger stands: it may already be negative. */
  before: number;
  /** The cash at its end once the change is saved, always negative. */
  after: number;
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
 * The days a change to a Ledger's transactions leaves both lower and below
 * zero, from today on: today, then each later day a scheduled transaction
 * settles on before or after it, since cash only changes then. Days before
 * today are history, which isn't checked. Each warning picks the days it
 * counts: a deposit's change all of them (`depositChangeBelowZero`), a spend
 * its own day and those it takes below zero itself (`spendOutcome`). A
 * Bill's row warns of its next payment by its own test (`billRowFacts`).
 */
export function daysTakenBelowZero({
  ledger,
  postedThrough,
  before,
  after,
}: LedgerChange): DayBelowZero[] {
  const later = [...before, ...after]
    .map((tx) => tx.date)
    .filter((date) => !isPosted({ date }, postedThrough));
  return [...new Set([postedThrough, ...later])]
    .map((day) => ({
      after: cashOn(ledger, after, day),
      before: cashOn(ledger, before, day),
      day,
    }))
    .filter((cash) => cash.after < 0 && cash.after < cash.before);
}

/** How far below zero the deepest of `days` ends, in dollars; zero for none. */
export function deepestBelowZero(days: DayBelowZero[]): number {
  return Math.max(0, ...days.map(({ after }) => -after)) / 100;
}
