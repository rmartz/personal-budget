import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  startingCashOf,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { cashCapOn, type LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import {
  balanceCents,
  groupLedgerDays,
  type LedgerBalanceResult,
  type LedgerDay,
  settleLedgerDay,
} from "@/lib/reconciliation/ledger-balance";

export interface LedgerPeriodChangeInput {
  /** The ledger's cash caps; each day settles with the cap in force on it. */
  ledger: LedgerCashCaps;
  /** Whether a calendar day falls in the period, e.g. the current month. */
  inPeriod: (date: CalendarDay) => boolean;
  /** Every transaction of the ledger, not only the period's. */
  transactions: BudgetLedgerTransaction[];
}

export interface LedgerPeriodChange {
  /** How much the period's transactions changed the cash balance. */
  cashChange: number;
  /**
   * How much the period's transactions changed the invested balance: a net
   * buy when positive (cash → invested), a net sale when negative.
   */
  investmentChange: number;
}

/**
 * How a period's transactions changed a ledger's cash and invested balances.
 *
 * Settles every day exactly as `calculateLedgerBalance` does
 * (`groupLedgerDays` / `settleLedgerDay`), and adds up the change each of
 * the period's days made to each balance. The figures therefore reconcile
 * with the ledger's balances: the cash and invested changes add up to the
 * period's deposits minus expenses (less a starting balance, below), and each
 * is the period's step in that balance's settlement.
 *
 * A starting balance (#849) is money the ledger already had, not a change:
 * in its period the change is measured from it, so a ledger with nothing but
 * its starting balance changed by nothing (#1131).
 */
export function calculateLedgerPeriodChange({
  ledger,
  inPeriod,
  transactions,
}: LedgerPeriodChangeInput): LedgerPeriodChange {
  let balance: LedgerBalanceResult = { cashBalance: 0, investmentBalance: 0 };
  let cashChange = 0;
  let investmentChange = 0;
  for (const day of groupLedgerDays(transactions)) {
    const next = settleLedgerDay(
      balance,
      day.net,
      cashCapOn(ledger, day.date),
      day.invested,
      day.retained,
      day.movedIn,
      day.movedOut,
    );
    if (inPeriod(day.date)) {
      const start = startingStep(balance, day, cashCapOn(ledger, day.date));
      cashChange += next.cashBalance - start.cashBalance;
      investmentChange += next.investmentBalance - start.investmentBalance;
    }
    balance = next;
  }
  return {
    cashChange: balanceCents(cashChange),
    investmentChange: balanceCents(investmentChange),
  };
}

/**
 * The balance a day's change is measured from: the balance before it, or on
 * the day of a starting balance, that balance settled with just its starting
 * balance (the oldest entry on its day).
 */
function startingStep(
  before: LedgerBalanceResult,
  day: LedgerDay,
  cashCap: number | undefined,
): LedgerBalanceResult {
  const starting = day.transactions.find((tx) => tx.kind === "startingBalance");
  return starting === undefined
    ? before
    : settleLedgerDay(
        before,
        starting.amount,
        cashCap,
        startingInvestedOf(starting),
        startingCashOf(starting),
      );
}
