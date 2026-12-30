import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { coverEarlyBills } from "@/lib/reconciliation/early-bills";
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
  /**
   * The Bill payments from before the month its balances still hold, posted or
   * not (#1360). `transactions` leaves them out.
   */
  early?: BudgetLedgerTransaction[];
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
 * An early Bill payment counts as far as its Ledger's cash covers it on its due
 * day (`coverEarlyBills`), whether or not it has posted.
 *
 * Without ledgers that have been used, `ledgers` is empty, so holdings aren't
 * taken for a gain to sell. A Bill's payments don't count as use.
 */
export function ledgerCounts({
  depositsBefore,
  early = [],
  ledgers,
  transactions,
  ...counting
}: LedgerCountsInput): LedgerCounts {
  const { bounds } = counting;
  const ledgerIds = new Set(ledgers.map(({ id }) => id));
  const inMonth = transactions.filter(
    (tx) => ledgerIds.has(tx.ledgerId) && tx.date < bounds.end,
  );
  const splitWith = (covered: BudgetLedgerTransaction[]) =>
    splitWaiting({
      depositsBefore,
      isPosted: (tx) => covered.includes(tx) || isInMonthFigures(tx, counting),
      transactions: [...inMonth, ...covered],
    });
  const { covered, earlyBills } = coverEarlyBills({
    countedWith: (soFar) => splitWith(soFar).counted,
    early,
    ledgers,
  });
  const { counted, waiting } = splitWith(covered);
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
  return {
    ...(early.length > 0 && { earlyBills }),
    ledgers: counted.some((tx) => tx.billDueOn === undefined) ? figures : [],
    scheduledCash: Object.fromEntries(
      landed.flatMap((after, index) => {
        const added = toCents(
          cash([after]) - cash(figures.slice(index, index + 1)),
        );
        return added > 0 ? [[after.ledgerId, added]] : [];
      }),
    ),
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
