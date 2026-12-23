export const DASHBOARD_VIEW_COPY = {
  annuitiesActive: (count: number) => `${String(count)} active`,
  annuitiesMonthly: (total: string) => `${total} / month`,
  balancesToEnter: (count: number) =>
    `${String(count)} ${count === 1 ? "balance" : "balances"} to enter`,
  cashAndInvested: (cash: string, invested: string) =>
    `${cash} cash · ${invested} invested`,
  cashGap: (amount: string) => `${amount} cash gap`,
  closedWithoutResult: (month: string) => `${month} closed without a result`,
  expenseCount: (count: number) => `${String(count)} recurring`,
  lastResult: {
    cashGap: (month: string, amount: string) =>
      `${month} closed with a ${amount} cash gap`,
    none: (month: string) => `${month} closed with nothing to buy or sell`,
    toInvest: (month: string, amount: string) =>
      `${month} closed with ${amount} to invest`,
    toSell: (month: string, amount: string) =>
      `${month} closed with ${amount} to sell`,
  },
  lastUnavailable: (month: string) => `${month} couldn't be shown`,
  ledgersActive: (count: number) => `${String(count)} active`,
  ledgersUnused: "No money in ledgers as of this month",
  loading: "Loading your dashboard",
  monthActivity: (deposits: string, spending: string) =>
    `This month: ${deposits} in, ${spending} out`,
  moveToCash: (amount: string) => `${amount} to cash`,
  moveToInvestments: (amount: string) => `${amount} to investments`,
  noAccounts: "No accounts yet",
  noExpenses: "No recurring expenses yet",
  noLedgers: "No ledgers yet",
  noOpenGoals: "No open goals",
  noTransactions: "No transactions yet",
  recentTransactions: "Recent transactions",
  sharesFrom: (month: string) => `Holdings as of ${month}`,
  tagline: "See your money at a glance and log spending from a Ledger.",
  title: "Dashboard",
  transactionsUnavailable: "Transactions couldn't be loaded",
  unallocatedCash: (amount: string) => `${amount} unallocated`,
  unreadableHolding: "Some investments couldn't be read",
} as const;
