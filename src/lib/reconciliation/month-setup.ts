import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { InvestmentAccount } from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { ReconciliationExpense } from "@/lib/firebase/schema/reconciliation-expenses";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";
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
 * Whether `record` counts in `month` (`YYYY-MM`): it was added in that month or
 * before (or before records said when), or something was entered for it there
 * (`entered`, the month's values by record id).
 */
export function countsInMonth(
  month: string,
  { createdMonth, id }: SetupRecord,
  entered: Record<string, unknown>,
): boolean {
  return (
    createdMonth === undefined ||
    createdMonth <= month ||
    entered[id] !== undefined
  );
}

/**
 * Today's setup as `month` (`YYYY-MM`) counts it: without what was added in a
 * later month and has nothing entered for this one. A month that has ended
 * keeps being worked out, and closes, with today's setup, so an account added
 * after it would otherwise count in it with no balance and leave it without a
 * result (#984). Something entered for the month keeps a record in it, whenever
 * it was added. A record with no `createdMonth` counts in every month. A month
 * that would be left with no cash account, or no holding, of its own counts
 * the later ones instead, so it asks for their balances rather than for an
 * account or holding to be added.
 */
export function setupForMonth(
  month: string,
  { accounts, cards, expenses, holdings }: MonthSetup,
  entries: ReconciliationEntryValues,
): MonthSetup {
  const counts = (entered: Record<string, unknown>) => (record: SetupRecord) =>
    countsInMonth(month, record, entered);
  const monthAccounts = accounts.filter(counts(entries.accountBalances));
  const monthHoldings = holdings.filter(counts(entries.holdingBalances));
  return {
    accounts: monthAccounts.some((a) => CASH_TIERS.has(a.tier))
      ? monthAccounts
      : accounts,
    cards: cards.filter(counts(entries.cardBalances)),
    expenses: expenses.filter(counts(entries.expenseAmounts)),
    holdings: monthHoldings.length > 0 ? monthHoldings : holdings,
  };
}
