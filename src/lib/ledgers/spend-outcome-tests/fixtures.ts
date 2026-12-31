import type { CalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { SpendLedger } from "@/lib/ledgers/spend-outcome";

export function makeSpendTransaction(
  type: BudgetLedgerTransactionType,
  amount: number,
  date: CalendarDay,
): BudgetLedgerTransaction {
  return {
    amount,
    createdAt: new Date(0),
    date,
    description: "",
    id: `${type}-${date}-${String(amount)}`,
    ledgerId: "ledger",
    order: "a0",
    type,
  };
}

/**
 * A ledger that holds `cash` and `invested` from early 2026: a deposit with
 * a cash cap of `cash` splits them, and a negative `cash` is an overspend.
 */
export function makeSpendLedger(cash: number, invested = 0): SpendLedger {
  const day = "2026-01-01";
  return {
    ledger: { cashCap: Math.max(0, cash) },
    postedThrough: day,
    scheduled: [],
    posted: [
      makeSpendTransaction(
        BudgetLedgerTransactionType.Deposit,
        Math.max(0, cash) + invested,
        day,
      ),
      makeSpendTransaction(
        BudgetLedgerTransactionType.Expense,
        Math.max(0, -cash),
        day,
      ),
    ],
  };
}
