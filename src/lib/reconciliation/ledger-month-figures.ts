import type { CalendarDay } from "@/lib/calendar-day";
import { isIsoMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { cashCapBefore, type LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import { calculateMonthlyInvestmentTarget } from "@/lib/reconciliation/monthly-investment-target";
import { waitsWithDeposits } from "@/lib/reconciliation/scheduled-deposits";

export interface MonthBounds {
  /** The month's first calendar day, as `YYYY-MM-DD`. */
  start: CalendarDay;
  /** The following month's first calendar day; exclusive. */
  end: CalendarDay;
}

/**
 * Parses a `YYYY-MM` month into its first calendar day and the next month's,
 * or returns `undefined` when the string is not a valid month. Transactions
 * are dated by calendar day, so they compare against these as strings.
 */
export function monthBounds(month: string): MonthBounds | undefined {
  if (!isIsoMonth(month)) return undefined;
  return { start: `${month}-01`, end: `${shiftIsoMonth(month, 1)}-01` };
}

export interface LedgerMonthFiguresLedger extends LedgerCashCaps {
  id: string;
  name: string;
}

export interface LedgerMonthFiguresInput {
  bounds: MonthBounds;
  /**
   * The month's Bill payments (`ledgerBillPayments`), held or paid, by
   * transaction id. They count before they post too (#1291).
   */
  billPaymentIds?: ReadonlySet<string>;
  /**
   * For balances entered before this day, the date of a deposit they can't
   * include: that deposit, and what waits with it (`waitsWithDeposits`), isn't
   * counted, even once its date has come (#1359).
   */
  depositsBefore?: CalendarDay;
  ledger: LedgerMonthFiguresLedger;
  /**
   * The last day whose transactions have posted: the browser's today, or the
   * server's (`serverPostedThroughDay`) where no browser asked. In the
   * current month, and one that hasn't started, the figures count only
   * transactions dated by it, so a scheduled one counts from its date
   * (#1157); a month that has ended is cut at its end.
   */
  postedThrough: CalendarDay;
  /** The ledger's transactions; any dated after the month are ignored. */
  transactions: BudgetLedgerTransaction[];
}

export interface LedgerMonthFigures {
  /** Cash portion at the end of the month. */
  cashBalance: number;
  /** The cash cap in force at the end of the month. */
  cashCap: number | undefined;
  /** Investment portion at the end of the month. */
  investmentBalance: number;
  ledgerId: string;
  ledgerName: string;
  /** The month's net change in the investment portion; positive = buy. */
  monthlyInvestmentTarget: number;
}

/**
 * Whether a month's figures count a transaction: any dated by the month's
 * end, once posted. For a month opened before it starts, one dated between
 * today and its 1st hasn't moved the bank's money yet, so it isn't counted
 * either. The month's Bill payments, held or paid, count whatever today is, so
 * their money is never kept in a Ledger too, and nothing changes as they post.
 * A deposit dated after the balances were entered waits for newer ones
 * (`depositsBefore`, #1359): it can't be in them, so counting it could show a
 * shortfall no new entry caused. A transfer between Ledgers after it waits too.
 */
export function isInMonthFigures(
  tx: Pick<
    BudgetLedgerTransaction,
    "date" | "id" | "kind" | "transferId" | "type"
  >,
  {
    bounds,
    billPaymentIds,
    depositsBefore,
    postedThrough,
  }: Pick<
    LedgerMonthFiguresInput,
    "bounds" | "billPaymentIds" | "depositsBefore" | "postedThrough"
  >,
): boolean {
  if (tx.date >= bounds.end) return false;
  if (billPaymentIds?.has(tx.id) === true) return true;
  return (
    tx.date <= postedThrough &&
    (depositsBefore === undefined ||
      tx.date < depositsBefore ||
      !waitsWithDeposits(tx))
  );
}

/**
 * A ledger's cash and investment portions at the end of a month, and that
 * month's investment target. Each transaction counts on its picked calendar
 * day. Transactions before the month give the starting balances; the month's
 * own transactions are replayed from there.
 */
export function calculateLedgerMonthFigures({
  bounds,
  billPaymentIds,
  depositsBefore,
  ledger,
  postedThrough,
  transactions,
}: LedgerMonthFiguresInput): LedgerMonthFigures {
  const counted = transactions.filter((tx) =>
    isInMonthFigures(tx, {
      bounds,
      billPaymentIds,
      depositsBefore,
      postedThrough,
    }),
  );
  const before = counted.filter((tx) => tx.date < bounds.start);
  const during = counted.filter((tx) => tx.date >= bounds.start);
  const start = calculateLedgerBalance({
    ledger,
    transactions: before,
  });
  // One replay through the month's end, each transaction on its picked day.
  // This differs from the ledger page's balance only when transactions are
  // dated after the month.
  const end = calculateLedgerBalance({
    ledger,
    transactions: [...before, ...during],
  });
  const { netInvestmentTarget } = calculateMonthlyInvestmentTarget({
    ledger,
    startingCashBalance: start.cashBalance,
    startingInvestmentBalance: start.investmentBalance,
    transactions: during,
  });
  return {
    cashBalance: end.cashBalance,
    cashCap: cashCapBefore(ledger, bounds.end),
    investmentBalance: end.investmentBalance,
    ledgerId: ledger.id,
    ledgerName: ledger.name,
    monthlyInvestmentTarget: netInvestmentTarget,
  };
}
