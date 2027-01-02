export const LEDGER_DETAIL_COPY = {
  addDepositButton: "Add deposit",
  addExpenseButton: "Add expense",
  // Split so the tooltip sits on the word it explains, not on the amount
  // (#1257). A translation can put the term anywhere in the line.
  available: ({ amount }: { amount: string }) => ({
    after: "",
    before: `${amount} `,
    term: "free",
  }),
  availableHint:
    "Cash and invested money no Budget or Goal holds, less what Goals spent ahead of funding.",
  breadcrumbParent: "Ledgers",
  headerCashCap: (cap: string) => `Cash cap ${cap}`,
  headerGoals: (count: number) =>
    `${String(count)} active ${count === 1 ? "goal" : "goals"}`,
  headerNoCashCap: "No cash cap",
  headerSummary: (cap: string, goals: string) => `${cap} · ${goals}`,
  investedBelowZeroNotice: (amount: string) =>
    `Investments are ${amount} below zero. Move cash to Investments to cover it.`,
  loadError: "Couldn't load this ledger. Refresh the page to try again.",
  monthChange: (change: string) => `(${change})`,
  monthChangeHint: "Change this month",
  monthDepositsLabel: "Deposits",
  monthExpensesLabel: "Expenses",
  monthNetInLabel: "Net in",
  monthNetLabel: "Net",
  monthNetOutLabel: "Net out",
  monthSectionTitle: "This month",
  monthTransfersHint: "Money moved between this Ledger and another.",
  monthTransfersLabel: "Transfers",
  moveMoneyButton: "Move money",
  nextStepsBillButton: "Add a bill",
  nextStepsBudgetButton: "Add a budget",
  nextStepsDepositButton: "Add a deposit",
  nextStepsDescription: "Deposit Account money here to budget it.",
  nextStepsExpenseButton: "Add an expense",
  nextStepsGoalButton: "Add a goal",
  nextStepsTitle: "This Ledger is empty",
  overallocated: ({ amount }: { amount: string }) => ({
    after: "",
    before: `${amount} `,
    term: "overallocated",
  }),
  overallocatedHint:
    "Budgets and Goals hold more than this Ledger has. Deposits cover it first.",
  overspentNotice: (amount: string) =>
    `Cash is ${amount} below zero. Add a deposit to cover it.`,
  scheduledChange: ({ amount }: { amount: string }) => `${amount} scheduled`,
  scheduledChangeHint: "Transactions dated after today.",
  splitCashLabel: "Cash",
  splitInvestmentLabel: "Invested",
  splitSectionTitle: "Cash / Investment",
  tagline: "Deposits, spending and what this Ledger funds.",
  totalSectionTitle: "Total balance",
  totalSubLabel: (cash: string, invested: string) =>
    `${cash} cash + ${invested} invested`,
} as const;

export const LEDGER_GOALS_SUMMARY_COPY = {
  addBillButton: "Add bill",
  addBudgetButton: "Add budget",
  addGoalButton: "Add goal",
  billsTab: ({ count }: { count: number }) => `Bills (${String(count)})`,
  // Read with the Bills tab's name, for its warning triangle.
  billsTabWarning: ({ count }: { count: number }) =>
    count === 1
      ? "1 Bill would take the Ledger's cash below zero."
      : `${String(count)} Bills would take the Ledger's cash below zero.`,
  budgetsTab: ({ count }: { count: number }) => `Budgets (${String(count)})`,
  goalsTab: ({ count }: { count: number }) => `Goals (${String(count)})`,
  seeAllLink: (count: number) => `See all ${String(count)} goals`,
  tabsLabel: "What this Ledger funds",
  title: "Budgets, Goals & Bills",
} as const;

export const LEDGER_NOT_FOUND_COPY = {
  backLink: "Back to Ledgers",
  description: "It may have been deleted.",
  title: "Ledger not found",
} as const;
