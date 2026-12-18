export const DASHBOARD_VIEW_COPY = {
  annuitiesActive: (count: number) => `${String(count)} active`,
  annuitiesMonthly: (total: string) => `${total} / month`,
  balancesToEnter: (count: number) =>
    `${String(count)} ${count === 1 ? "balance" : "balances"} to enter`,
  cashGap: (amount: string) => `${amount} gap`,
  closedWithoutResult: (month: string) => `${month}: closed without a result`,
  expenseCount: (count: number) => `${String(count)} recurring`,
  lastResult: (month: string, label: string, amount: string) =>
    `${month}: ${label} ${amount}`,
  ledgersActive: (count: number) => `${String(count)} active`,
  noAccounts: "No accounts yet",
  noAnnuities: "No annuities yet",
  noExpenses: "No recurring expenses yet",
  noLedgers: "No ledgers yet",
  noOpenGoals: "No open goals",
  sharesFrom: (month: string) => `Holdings as of ${month}`,
  title: "Dashboard",
  unallocatedCash: (amount: string) => `${amount} unallocated`,
} as const;
