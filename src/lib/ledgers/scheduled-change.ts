import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { splitScheduled } from "@/lib/ledgers/scheduled";
import {
  calculateLedgerBalance,
  type LedgerBalanceResult,
} from "@/lib/reconciliation/ledger-balance";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

interface ScheduledChangeInput {
  ledger: LedgerCashCaps;
  /** The browser's today (`usePostedThroughDay`). */
  postedThrough: CalendarDay;
  /** Every transaction of the ledger, scheduled ones too. */
  transactions: BudgetLedgerTransaction[];
}

function totalCents({ cashBalance, investmentBalance }: LedgerBalanceResult) {
  return dollarsToWholeCents(cashBalance + investmentBalance);
}

/**
 * How much the ledger's total (cash plus invested) changes once every
 * transaction dated after today has posted: a rise (+) or a fall (−), for the
 * line under its total (#1157, #1177). Undefined when none is scheduled, or
 * when they net to zero, as a scheduled move between cash and investments
 * alone does.
 */
export function scheduledChange({
  ledger,
  postedThrough,
  transactions,
}: ScheduledChangeInput): number | undefined {
  const { posted, scheduled } = splitScheduled(transactions, postedThrough);
  if (scheduled.length === 0) return undefined;
  const now = totalCents(
    calculateLedgerBalance({ ledger, transactions: posted }),
  );
  const after = totalCents(calculateLedgerBalance({ ledger, transactions }));
  return after === now ? undefined : (after - now) / 100;
}
