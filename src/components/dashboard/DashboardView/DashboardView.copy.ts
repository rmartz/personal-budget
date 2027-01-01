export const DASHBOARD_VIEW_COPY = {
  annuitiesActive: (count: number) => `${String(count)} active`,
  annuitiesMonthly: (total: string) => `${total} / month`,
  balancesToEnter: (count: number) =>
    `${String(count)} ${count === 1 ? "balance" : "balances"} to enter`,
  billCount: ({ count }: { count: number }) =>
    count === 1 ? "1 Bill" : `${String(count)} Bills`,
  cashAndInvested: (cash: string, invested: string) =>
    `${cash} cash · ${invested} invested`,
  cashGap: (amount: string) => `${amount} cash gap`,
  closedWithoutResult: (month: string) => `${month} closed without a result`,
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
  ledgerBalances: "Ledger Balances",
  ledgersScheduled: "Ledger deposits are scheduled",
  ledgersUnused: "No money in ledgers as of this month",
  loading: "Loading your dashboard",
  monthInOut: ({
    deposits,
    spending,
  }: {
    deposits: string;
    spending: string;
  }) => `${deposits} in · ${spending} out`,
  monthNet: ({ amount, net }: { amount: string; net: number }) =>
    net > 0
      ? `Net in ${amount} this month`
      : net < 0
        ? `Net out ${amount} this month`
        : `Net ${amount} this month`,
  moreLedgers: ({ count }: { count: number }) => `${String(count)} more`,
  moveToCash: (amount: string) => `${amount} to cash`,
  moveToInvestments: (amount: string) => `${amount} to investments`,
  noAccounts: "No accounts yet",
  noBills: "No Bills or Subscriptions yet",
  noLedgers: "No ledgers yet",
  noOpenGoals: "No open goals",
  noTransactions: "No transactions yet",
  recentTransactions: "Recent Transactions",
  sharesFrom: (month: string) => `Holdings as of ${month}`,
  tagline: "Your money at a glance across Accounts, Ledgers and Goals.",
  title: "Dashboard",
  transactionsUnavailable: "Transactions couldn't be loaded",
  unallocatedCash: (amount: string) => `${amount} unallocated`,
  unreadableHolding: "Some investments couldn't be read",
} as const;
