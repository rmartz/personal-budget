import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";

/** The accounts, cards, expenses and holdings a month is worked out with. */
export interface MonthSetup {
  accounts: ReconciliationAccount[];
  cards: CreditCard[];
  expenses: ReconciliationExpense[];
  holdings: InvestmentAccount[];
}

interface SetupRecord {
  createdMonth?: string;
  id: string;
}

/**
 * Today's setup as `month` (`YYYY-MM`) counts it: without what was added in a
 * later month and has nothing entered for this one. A month that has ended
 * keeps being worked out, and closes, with today's setup, so an account added
 * after it would otherwise count in it with no balance and leave it without a
 * result (#984). Something entered for the month keeps a record in it, whenever
 * it was added. A record with no `createdMonth` counts in every month.
 */
export function setupForMonth(
  month: string,
  { accounts, cards, expenses, holdings }: MonthSetup,
  entries: ReconciliationEntryValues,
): MonthSetup {
  const counts =
    (entered: Record<string, unknown>) =>
    ({ createdMonth, id }: SetupRecord) =>
      createdMonth === undefined ||
      createdMonth <= month ||
      entered[id] !== undefined;
  return {
    accounts: accounts.filter(counts(entries.accountBalances)),
    cards: cards.filter(counts(entries.cardBalances)),
    expenses: expenses.filter(counts(entries.expenseAmounts)),
    holdings: holdings.filter(counts(entries.holdingBalances)),
  };
}
