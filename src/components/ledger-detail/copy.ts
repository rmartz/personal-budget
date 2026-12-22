export const LEDGER_DETAIL_COPY = {
  addDepositButton: "Add deposit",
  addExpenseButton: "Add expense",
  afterScheduled: ({ amount }: { amount: string }) =>
    `${amount} after scheduled`,
  afterScheduledHint:
    "The total once every scheduled transaction has reached its date. A transaction dated in the future counts in balances and funding only from its date.",
  available: (amount: string) => `${amount} free`,
  availableHint:
    "Money in this ledger that no goal holds, less what any goal has spent beyond what it holds: that spending is still owed, so it isn't free. Creating a goal or raising its target doesn't take this money on its own: goals fill from money that comes in later.",
  breadcrumbParent: "Ledgers",
  headerCashCap: (cap: string) => `Cash cap ${cap}`,
  headerGoals: (count: number) =>
    `${String(count)} active ${count === 1 ? "goal" : "goals"}`,
  headerNoCashCap: "No cash cap",
  headerSummary: (cap: string, goals: string) => `${cap} · ${goals}`,
  investedBelowZeroNotice: (amount: string) =>
    `Investments are ${amount} below zero: move cash to investments to cover it.`,
  loadError: "Couldn't load this ledger. Refresh the page to try again.",
  monthChange: (change: string) => `(${change})`,
  monthChangeHint: "Change this month",
  monthDepositsLabel: "Deposits",
  monthExpensesLabel: "Expenses",
  monthNetLabel: "Net",
  monthSectionTitle: "This month",
  monthTransfersHint:
    "Money moved between this ledger and another, such as a goal's funding when the goal moved. It isn't a deposit or an expense.",
  monthTransfersLabel: "Transfers",
  moveMoneyButton: "Move money",
  nextStepsBudgetButton: "Add a budget",
  nextStepsDepositButton: "Add a deposit",
  nextStepsDescription:
    "Add the money you have for it, record something you spent, or plan with a budget or a goal.",
  nextStepsExpenseButton: "Add an expense",
  nextStepsGoalButton: "Add a goal",
  nextStepsTitle: "This ledger is empty",
  overallocated: (amount: string) => `${amount} overallocated`,
  overallocatedHint:
    "This ledger's budgets and goals hold, or have spent, more than it has. The next deposits cover the shortfall first, before any reaches a budget or goal, except a deposit made for one goal, which still goes to that goal.",
  overspentNotice: (amount: string) =>
    `Cash is ${amount} below zero: deposits pay it back first.`,
  splitCashLabel: "Cash",
  splitInvestmentLabel: "Invested",
  splitSectionTitle: "Cash / Investment",
  totalSectionTitle: "Total balance",
  totalSubLabel: (cash: string, invested: string) =>
    `${cash} cash + ${invested} invested`,
} as const;

export const LEDGER_GOALS_SUMMARY_COPY = {
  addBudgetButton: "Add budget",
  addGoalButton: "Add goal",
  seeAllLink: (count: number) => `See all ${String(count)} goals`,
  title: "Budgets & Goals",
} as const;

export const LEDGER_NOT_FOUND_COPY = {
  backLink: "Back to Ledgers",
  description:
    "This ledger doesn't exist. It may have been deleted, or the link may be out of date.",
  title: "Ledger not found",
} as const;
