import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { postedTransactions } from "@/lib/ledgers/scheduled";
import { scheduledChange } from "@/lib/ledgers/scheduled-change";
import { calculateLedgerBalance } from "@/lib/reconciliation/ledger-balance";
import type { Ledger } from "@/lib/types";

/**
 * A Ledger page's ledger with its balance, which counts posted transactions
 * only, and what its scheduled ones change it by: each counts from its date,
 * and until then shows in the scheduled change (#1157, #1177).
 */
export function ledgerPageFigures(
  budgetLedger: Ledger | undefined,
  transactions: BudgetLedgerTransaction[],
  postedThrough: CalendarDay,
): { ledger: Ledger | undefined; upcomingChange: number | undefined } {
  if (budgetLedger === undefined) {
    return { ledger: undefined, upcomingChange: undefined };
  }
  return {
    ledger: {
      ...budgetLedger,
      ...calculateLedgerBalance({
        ledger: budgetLedger,
        transactions: postedTransactions(transactions, postedThrough),
      }),
    },
    upcomingChange: scheduledChange({
      ledger: budgetLedger,
      postedThrough,
      transactions,
    }),
  };
}
