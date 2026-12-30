import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  isPlainDeposit,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  calculateLedgerMonthFigures,
  isInMonthFigures,
  type LedgerMonthFigures,
  type LedgerMonthFiguresLedger,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import type { LedgerCounts } from "@/lib/reconciliation/ledgers-in-month";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface LedgerCountsInput {
  billPaymentIds: ReadonlySet<string>;
  bounds: MonthBounds;
  /** For balances entered before this day (`isInMonthFigures`, #1359). */
  depositsBefore?: CalendarDay;
  ledgers: LedgerMonthFiguresLedger[];
  postedThrough: CalendarDay;
  /** Every Ledger's transactions. */
  transactions: BudgetLedgerTransaction[];
}

/**
 * The Ledgers' month figures, and what the deposits they don't count yet will
 * take out of the accounts' cash by the month's end (#1359): how much more the
 * Ledgers hold, in cash or to invest, once they land. What only brings an
 * overspent Ledger back to $0 isn't in it, since that cash has already been
 * spent, and neither is the part of a starting balance that came in invested.
 *
 * Without ledgers that have been used, `ledgers` is empty, so holdings aren't
 * taken for a gain to sell. A Bill's payments don't count as use.
 */
export function ledgerCounts({
  ledgers,
  transactions,
  ...counting
}: LedgerCountsInput): LedgerCounts {
  const { bounds } = counting;
  const isCounted = (tx: BudgetLedgerTransaction) =>
    isInMonthFigures(tx, counting);
  const ledgerIds = new Set(ledgers.map(({ id }) => id));
  const ofLedgers = transactions.filter(
    (tx) => ledgerIds.has(tx.ledgerId) && tx.date < bounds.end,
  );
  const hasBeenUsed = ofLedgers.some(
    (tx) => tx.billDueOn === undefined && isCounted(tx),
  );
  const deposits = ofLedgers.filter(
    (tx) => isPlainDeposit(tx) && !isCounted(tx),
  );
  const depositIds = new Set(deposits.map(({ id }) => id));
  const counts = ledgers.map((ledger) => {
    const own = ofLedgers.filter((tx) => tx.ledgerId === ledger.id);
    /** The figures with everything `counts` picks, whenever it is dated. */
    const figuresWith = (counts: (tx: BudgetLedgerTransaction) => boolean) =>
      calculateLedgerMonthFigures({
        bounds,
        ledger,
        postedThrough: bounds.end,
        transactions: own.filter(counts),
      });
    const counted = figuresWith(isCounted);
    if (deposits.length === 0) return { figures: counted, scheduled: 0 };
    const figures = withoutEarlySale(
      counted,
      figuresWith(
        (tx) =>
          isCounted(tx) || depositIds.has(tx.id) || tx.transferId !== undefined,
      ),
    );
    const arrivedInvested = own
      .filter((tx) => depositIds.has(tx.id))
      .reduce((total, tx) => total + startingInvestedOf(tx), 0);
    const landed = figuresWith((tx) => isCounted(tx) || depositIds.has(tx.id));
    return {
      figures,
      scheduled: heldBy(landed) - heldBy(figures) - arrivedInvested,
    };
  });
  return {
    ledgers: hasBeenUsed ? counts.map(({ figures }) => figures) : [],
    scheduledDeposits: Math.max(
      0,
      toCents(counts.reduce((sum, { scheduled }) => sum + scheduled, 0)),
    ),
  };
}

/**
 * `counted` without a sale only the missing deposits call for. A Bill or
 * expense counts while the deposit that pays for it is still scheduled, so on
 * its own it would draw on what the Ledger has invested, to be bought back once
 * the deposit counts. The Ledger sells only what `planned`, with this month's
 * deposits and transfers in, still sells. Until then its cash is that much
 * lower, down to $0, and the deposits pay for the rest.
 */
function withoutEarlySale(
  counted: LedgerMonthFigures,
  planned: LedgerMonthFigures,
): LedgerMonthFigures {
  const kept = toCents(
    Math.min(0, planned.monthlyInvestmentTarget) -
      counted.monthlyInvestmentTarget,
  );
  return kept <= 0
    ? counted
    : {
        ...counted,
        cashBalance: Math.min(
          counted.cashBalance,
          Math.max(0, toCents(counted.cashBalance - kept)),
        ),
        investmentBalance: toCents(counted.investmentBalance + kept),
        monthlyInvestmentTarget: toCents(
          counted.monthlyInvestmentTarget + kept,
        ),
      };
}

/** What a Ledger keeps: its cash, none when overspent, and what it invests. */
function heldBy({ cashBalance, investmentBalance }: LedgerMonthFigures) {
  return Math.max(0, cashBalance) + investmentBalance;
}
