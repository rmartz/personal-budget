import { todayCalendarDay } from "@/lib/calendar-day";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { Ledger } from "@/lib/types";

export const ledger: Ledger = {
  id: "ledger-1",
  name: "Test Ledger",
  cashBalance: 300,
  investmentBalance: 100,
};

export function makeTransaction(
  overrides: Partial<BudgetLedgerTransaction> = {},
): BudgetLedgerTransaction {
  return {
    id: "tx-1",
    ledgerId: "ledger-1",
    date: todayCalendarDay(),
    description: "Paycheck",
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    order: "V",
    amount: 70,
    type: BudgetLedgerTransactionType.Deposit,
    ...overrides,
  };
}
