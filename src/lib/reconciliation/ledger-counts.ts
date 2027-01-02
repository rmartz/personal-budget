import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { KEPT_SINCE } from "@/lib/reconciliation/kept-investments";
import { ledgerInvestedMonths } from "@/lib/reconciliation/ledger-invested-months";
import {
  calculateLedgerMonthFigures,
  isInMonthFigures,
  type LedgerMonthFigures,
  type LedgerMonthFiguresLedger,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import type { LedgerCounts } from "@/lib/reconciliation/ledgers-in-month";
import { toCents } from "@/lib/reconciliation/to-cents";
import { splitWaiting } from "@/lib/reconciliation/waiting-transactions";

export interface LedgerCountsInput {
  billPaymentIds: ReadonlySet<string>;
  bounds: MonthBounds;
  /** For balances entered before this day (`splitWaiting`). */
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
  depositsBefore,
  ledgers,
  transactions,
  ...counting
}: LedgerCountsInput): LedgerCounts {
  const { bounds } = counting;
  const ledgerIds = new Set(ledgers.map(({ id }) => id));
  const inMonth = transactions.filter(
    (tx) => ledgerIds.has(tx.ledgerId) && tx.date < bounds.end,
  );
  const { counted, waiting } = splitWaiting({
    depositsBefore,
    isPosted: (tx) => isInMonthFigures(tx, counting),
    transactions: inMonth,
  });
  const figuresOf = (chosen: BudgetLedgerTransaction[]) =>
    ledgers.map((ledger) =>
      calculateLedgerMonthFigures({
        bounds,
        ledger,
        // `chosen` says what counts, so nothing more is left out by its date.
        postedThrough: bounds.end,
        transactions: chosen.filter((tx) => tx.ledgerId === ledger.id),
      }),
    );
  const landed = waiting.length > 0 ? figuresOf([...counted, ...waiting]) : [];
  const figures =
    waiting.length > 0
      ? withoutEarlySale(figuresOf(counted), landed)
      : figuresOf(counted);
  const arrivedInvested = sumOf(waiting, startingInvestedOf);
  const toInvest =
    waiting.length > 0
      ? invested(landed) - invested(figures) - arrivedInvested
      : 0;
  const toCash = waiting.length > 0 ? cash(landed) - cash(figures) : 0;
  const used = counted.some((tx) => tx.billDueOn === undefined);
  return {
    earlierMonths: used
      ? ledgerInvestedMonths({
          before: bounds.start,
          ledgers,
          since: KEPT_SINCE,
          transactions: counted,
        })
      : [],
    ledgers: used ? figures : [],
    scheduledDeposits: Math.max(0, toCents(toCash + toInvest)),
    scheduledToInvest: Math.max(0, toCents(toInvest)),
  };
}

/**
 * `counted` without a sale only the waiting deposits' absence calls for. A
 * Bill or expense counts while the deposit that pays for it waits, so on its
 * own it would draw on what the Ledgers have invested, to be bought back once
 * the deposit counts. Together the Ledgers sell only what they would with the
 * deposits in (`landed`), since one Ledger's buy offsets another's sale. A
 * Ledger that doesn't sell yet has that much less cash, down to $0, and the
 * deposits pay for the rest.
 */
function withoutEarlySale(
  counted: LedgerMonthFigures[],
  landed: LedgerMonthFigures[],
): LedgerMonthFigures[] {
  const targetOf = (f: LedgerMonthFigures) => f.monthlyInvestmentTarget;
  let early = Math.max(
    0,
    toCents(Math.min(0, sumOf(landed, targetOf)) - sumOf(counted, targetOf)),
  );
  return counted.map((figures) => {
    const kept = Math.min(early, Math.max(0, toCents(-targetOf(figures))));
    early = toCents(early - kept);
    return kept === 0
      ? figures
      : {
          ...figures,
          cashBalance: Math.min(
            figures.cashBalance,
            Math.max(0, toCents(figures.cashBalance - kept)),
          ),
          investmentBalance: toCents(figures.investmentBalance + kept),
          monthlyInvestmentTarget: toCents(targetOf(figures) + kept),
        };
  });
}

function sumOf<T>(items: T[], amountOf: (item: T) => number): number {
  return items.reduce((sum, item) => sum + amountOf(item), 0);
}

/** The Ledgers' cash. An overspent one has none. */
const cash = (figures: LedgerMonthFigures[]) =>
  sumOf(figures, (f) => Math.max(0, f.cashBalance));

const invested = (figures: LedgerMonthFigures[]) =>
  sumOf(figures, (f) => f.investmentBalance);
