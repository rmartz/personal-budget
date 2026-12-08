import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

import { calculateLedgerBalance } from "./ledger-balance";
import { calculateMonthlyInvestmentTarget } from "./monthly-investment-target";

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export interface MonthBounds {
  /** First instant of the month (UTC). */
  start: Date;
  /** First instant of the following month (UTC); exclusive. */
  end: Date;
}

/**
 * Parses a `YYYY-MM` month into its UTC bounds, or returns `undefined` when
 * the string is not a valid month.
 */
export function monthBounds(month: string): MonthBounds | undefined {
  const match = MONTH_PATTERN.exec(month);
  if (!match) return undefined;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  return {
    start: new Date(Date.UTC(year, monthIndex, 1)),
    end: new Date(Date.UTC(year, monthIndex + 1, 1)),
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
 * month's investment target. Transactions before the month give the starting
 * balances; the month's own transactions are replayed from there.
 */
export function calculateLedgerMonthFigures({
  bounds,
  ledger,
  transactions,
}: LedgerMonthFiguresInput): LedgerMonthFigures {
  const before = transactions.filter((tx) => tx.date < bounds.start);
  const during = transactions.filter(
    (tx) => tx.date >= bounds.start && tx.date < bounds.end,
  );
  const start = calculateLedgerBalance({
    cashCap: ledger.cashCap,
    transactions: before,
  });
  const fromStart = {
    cashCap: ledger.cashCap,
    startingCashBalance: start.cashBalance,
    startingInvestmentBalance: start.investmentBalance,
    transactions: during,
  };
  const end = calculateLedgerBalance(fromStart);
  const { netInvestmentTarget } = calculateMonthlyInvestmentTarget(fromStart);
  return {
    cashBalance: end.cashBalance,
    cashCap: ledger.cashCap,
    investmentBalance: end.investmentBalance,
    ledgerId: ledger.id,
    ledgerName: ledger.name,
    monthlyInvestmentTarget: netInvestmentTarget,
  };
}
