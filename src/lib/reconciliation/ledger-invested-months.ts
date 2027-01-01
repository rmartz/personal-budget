import { type CalendarDay, calendarDayMonth } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { cashCapOn, type LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import {
  groupLedgerDays,
  type LedgerBalanceResult,
  settleLedgerDay,
} from "@/lib/reconciliation/ledger-balance";
import { toCents } from "@/lib/reconciliation/to-cents";

/** What a past month did to what the Ledgers have invested, all together. */
export interface LedgerInvestedMonth {
  /** What the Ledgers called for that month: a buy (+) or a sale (−). */
  called: number;
  /** What the Ledgers had invested at the month's end. */
  invested: number;
  month: string;
}

export interface LedgerInvestedMonthsInput {
  /** The first day after the months to list. */
  before: CalendarDay;
  ledgers: (LedgerCashCaps & { id: string })[];
  /** The first month to list, as `YYYY-MM`. */
  since: string;
  transactions: BudgetLedgerTransaction[];
}

/**
 * The months from `since` in which what the Ledgers have invested changed,
 * oldest first, settled a day at a time as their balances are. A starting
 * balance's invested part was there already, so it is no buy, as in
 * `calculateMonthlyInvestmentTarget`.
 */
export function ledgerInvestedMonths({
  before,
  ledgers,
  since,
  transactions,
}: LedgerInvestedMonthsInput): LedgerInvestedMonth[] {
  let investedBefore = 0;
  const changes = new Map<string, { arrived: number; change: number }>();
  for (const ledger of ledgers) {
    let balance: LedgerBalanceResult = { cashBalance: 0, investmentBalance: 0 };
    const days = groupLedgerDays(
      transactions.filter(
        (tx) => tx.ledgerId === ledger.id && tx.date < before,
      ),
    );
    for (const day of days) {
      const next = settleLedgerDay(
        balance,
        day.net,
        cashCapOn(ledger, day.date),
        day.invested,
        day.retained,
        day.movedIn,
        day.movedOut,
      );
      const change = next.investmentBalance - balance.investmentBalance;
      const month = calendarDayMonth(day.date);
      if (month < since) {
        investedBefore += change;
      } else {
        const sofar = changes.get(month) ?? { arrived: 0, change: 0 };
        changes.set(month, {
          arrived:
            sofar.arrived +
            day.transactions.reduce(
              (sum, tx) => sum + startingInvestedOf(tx),
              0,
            ),
          change: sofar.change + change,
        });
      }
      balance = next;
    }
  }
  let invested = investedBefore;
  return [...changes]
    .toSorted(([a], [b]) => a.localeCompare(b))
    .flatMap(([month, { arrived, change }]) => {
      if (toCents(change) === 0 && toCents(arrived) === 0) return [];
      invested += change;
      return [
        {
          called: toCents(change - arrived),
          invested: toCents(invested),
          month,
        },
      ];
    });
}
