import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { splitScheduled } from "@/lib/ledgers/scheduled";
import {
  calculateLedgerBalance,
  type LedgerBalanceResult,
} from "@/lib/reconciliation/ledger-balance";
import { toCents } from "@/lib/reconciliation/to-cents";

interface TotalAfterScheduledInput {
  ledger: LedgerCashCaps;
  /** The browser's today (`usePostedThroughDay`). */
  postedThrough: CalendarDay;
  /** Every transaction of the ledger, scheduled ones too. */
  transactions: BudgetLedgerTransaction[];
}

function totalOf({ cashBalance, investmentBalance }: LedgerBalanceResult) {
  return cashBalance + investmentBalance;
}

/**
 * The ledger's total (cash plus invested) once every scheduled transaction
 * has posted, for the line under its total (#1157). Undefined when none is
 * scheduled, or when they leave the total as it is, as a scheduled move
 * between cash and investments alone does.
 */
export function totalAfterScheduled({
  ledger,
  postedThrough,
  transactions,
}: TotalAfterScheduledInput): number | undefined {
  const { posted, scheduled } = splitScheduled(transactions, postedThrough);
  if (scheduled.length === 0) return undefined;
  const now = totalOf(calculateLedgerBalance({ ledger, transactions: posted }));
  const after = totalOf(calculateLedgerBalance({ ledger, transactions }));
  return toCents(after) === toCents(now) ? undefined : after;
}
