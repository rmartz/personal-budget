import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

import { calculateLedgerBalance } from "./ledger-balance";
import { calculateMonthlyInvestmentTarget } from "./monthly-investment-target";

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The calendar day a transaction was dated, as that day's UTC midnight.
 *
 * Transaction dates are calendar-day picks, but deposits are stored at UTC
 * midnight and expenses at the browser's local midnight (#659). Local
 * midnight lies within 12 hours of the picked day's UTC midnight for any
 * timezone between UTC-12 and UTC+12, so rounding to the nearest UTC
 * midnight recovers the picked day for both conventions.
 */
export function transactionCalendarDay(date: Date): Date {
  return new Date(Math.round(date.getTime() / DAY_MS) * DAY_MS);
}

export interface MonthBounds {
  /** First instant of the month (UTC). */
  start: Date;
  /** First instant of the following month (UTC); exclusive. */
  end: Date;
}

/**
 * Parses a `YYYY-MM` month into its UTC bounds, or returns `undefined` when
 * the string is not a valid month. Compare a transaction against these bounds
 * by its `transactionCalendarDay`, not its raw instant.
 */
export function monthBounds(month: string): MonthBounds | undefined {
  const match = MONTH_PATTERN.exec(month);
  if (!match) return undefined;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const utcDate = (y: number, m: number) => {
    const date = new Date(0);
    date.setUTCFullYear(y, m, 1);
    return date;
  };
  return {
    start: utcDate(year, monthIndex),
    end: utcDate(year, monthIndex + 1),
  };
}

export interface LedgerMonthFiguresLedger {
  cashCap?: number | undefined;
  id: string;
  name: string;
}

export interface LedgerMonthFiguresInput {
  bounds: MonthBounds;
  ledger: LedgerMonthFiguresLedger;
  /** The ledger's transactions; any dated after the month are ignored. */
  transactions: BudgetLedgerTransaction[];
}

export interface LedgerMonthFigures {
  /** Cash portion at the end of the month. */
  cashBalance: number;
  cashCap: number | undefined;
  /** Investment portion at the end of the month. */
  investmentBalance: number;
  ledgerId: string;
  ledgerName: string;
  /** The month's net change in the investment portion; positive = buy. */
  monthlyInvestmentTarget: number;
}

/**
 * A ledger's cash and investment portions at the end of a month, and that
 * month's investment target. Each transaction counts on its picked calendar
 * day (`transactionCalendarDay`). Transactions before the month give the
 * starting balances; the month's own transactions are replayed from there.
 */
export function calculateLedgerMonthFigures({
  bounds,
  ledger,
  transactions,
}: LedgerMonthFiguresInput): LedgerMonthFigures {
  const dated = transactions.map((tx) => ({
    ...tx,
    date: transactionCalendarDay(tx.date),
  }));
  const before = dated.filter((tx) => tx.date < bounds.start);
  const during = dated.filter(
    (tx) => tx.date >= bounds.start && tx.date < bounds.end,
  );
  const start = calculateLedgerBalance({
    cashCap: ledger.cashCap,
    transactions: before,
  });
  // One replay through the month's end, so the balances match the ledger's
  // own balance for the current month.
  const end = calculateLedgerBalance({
    cashCap: ledger.cashCap,
    transactions: [...before, ...during],
  });
  const { netInvestmentTarget } = calculateMonthlyInvestmentTarget({
    cashCap: ledger.cashCap,
    startingCashBalance: start.cashBalance,
    startingInvestmentBalance: start.investmentBalance,
    transactions: during,
  });
  return {
    cashBalance: end.cashBalance,
    cashCap: ledger.cashCap,
    investmentBalance: end.investmentBalance,
    ledgerId: ledger.id,
    ledgerName: ledger.name,
    monthlyInvestmentTarget: netInvestmentTarget,
  };
}
