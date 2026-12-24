export const GOALS_LIST_COPY = {
  addGoalButton: "Add goal",
  closedEmptyMessage: "No Closed Goals yet.",
  closedTab: (count: number) => `Closed Goals (${String(count)})`,
  emptyStateMessage: "No Goals yet.",
  errorMessage: "Failed to load goals. Please try again later.",
  etaFunded: "Funded",
  etaOverspent: "Overspent",
  etaOwed: "Spent ahead",
  etaPlaceholder: "Funding",
  filterClearLink: "Show all goals",
  filterEmptyMessage: "No open goals in this ledger.",
  filterNotice: (ledgerName: string) => `Showing goals in ${ledgerName}`,
  filterNoticeUnnamed: "Showing one ledger's goals",
  fullyFundedCount: (count: number) => `${String(count)} fully funded`,
  goalCount: (count: number) =>
    count === 1 ? "1 goal" : `${String(count)} goals`,
  openTab: (count: number) => `Open Goals (${String(count)})`,
  tagline: "Things you're saving up for and how close each is.",
  title: "Goals",
} as const;

export const GOAL_CARD_COPY = {
  closedLabel: (day: string) => `Closed ${day}`,
  eyebrowSeparator: "·",
  fullyFunded: "Fully funded",
  fullySpent: "Funding target reached",
  fundedLabel: (percent: number) => `${String(percent)}% funded`,
  ofTarget: (target: string) => `of ${target}`,
  overTargetLabel: (amount: string) => `Over target by ${amount}`,
  priorityLabel: (n: number) => `Priority ${String(n)}`,
  spentAheadLabel: (amount: string) => `${amount} spent ahead of funding`,
  spentAheadToGoLabel: (ahead: string, toGo: string) =>
    `${ahead} spent ahead of funding · ${toGo} to go`,
  spentLabel: ({ spent, unspent }: { spent: string; unspent: string }) =>
    `${spent} spent · ${unspent} unspent`,
  toGoLabel: (amount: string) => `${amount} to go`,
} as const;

export const GOAL_FIGURES_COPY = {
  closedSpent: ({ spent, target }: { spent: string; target: string }) =>
    `${spent} spent of ${target} target`,
  closedSpentAhead: ({
    ahead,
    spent,
    target,
  }: {
    ahead: string;
    spent: string;
    target: string;
  }) => `${spent} spent of ${target} target · ${ahead} spent ahead of funding`,
} as const;

export const GOAL_BAR_COPY = {
  funded: (amount: string) => `${amount} funded`,
  legend: "Blue is funded, grey spent ahead and red past the target.",
  overTarget: (amount: string) => `over target by ${amount}`,
  owed: (amount: string) => `${amount} spent ahead of funding`,
  owedPastTarget: (amount: string) =>
    `${amount} more spent ahead of funding past the target`,
  unfunded: (amount: string) => `${amount} still to fund`,
} as const;

export const GOAL_OWED_COPY = {
  hint: `Spent ahead of funding. Later deposits make it up. ${GOAL_BAR_COPY.legend}`,
} as const;

export const GOAL_OVERSPENT_BAR_COPY = {
  hint: `The bar runs to what was spent. ${GOAL_BAR_COPY.legend}`,
} as const;

export const GOAL_CASH_CAP_WARNING_COPY = {
  label: (cashCap: string) =>
    `Above the Ledger's ${cashCap} cash cap, so buying it draws on Investments.`,
} as const;
