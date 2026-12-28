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
  sortByEta: "By ETA",
  sortByPriority: "By priority",
  sortGroupLabel: "Sort Open Goals",
  tagline: "Things you're saving up for and how close each is.",
  title: "Goals",
} as const;

export const GOAL_CARD_COPY = {
  available: "available",
  availableLabel: ({ available }: { available: string }) =>
    `${available} available`,
  closedLabel: (day: string) => `Closed ${day}`,
  eyebrowSeparator: "·",
  fullyFunded: "Fully funded",
  fullySpent: "Funding target reached",
  fundedLabel: (percent: number) => `${String(percent)}% funded`,
  fundedOfTarget: ({ funded, target }: { funded: string; target: string }) =>
    `${funded} funded of ${target}`,
  overTargetLabel: (amount: string) => `Over target by ${amount}`,
  priorityLabel: (n: number) => `Priority ${String(n)}`,
  spentAheadLabel: (amount: string) => `${amount} spent ahead of funding`,
  spentAheadToTargetLabel: ({
    ahead,
    toTarget,
  }: {
    ahead: string;
    toTarget: string;
  }) => `${ahead} spent ahead of funding · ${toTarget} to target`,
  spentLabel: ({ spent }: { spent: string }) => `${spent} spent`,
  toTargetLabel: ({ amount }: { amount: string }) => `${amount} to target`,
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
  legend: "Pale blue is spent, grey spent ahead and red past the target.",
  overTarget: (amount: string) => `over target by ${amount}`,
  owed: (amount: string) => `${amount} spent ahead of funding`,
  owedPastTarget: (amount: string) =>
    `${amount} more spent ahead of funding past the target`,
  spent: ({ amount }: { amount: string }) => `${amount} funded and spent`,
  unfunded: (amount: string) => `${amount} still to fund`,
  unspent: ({ amount }: { amount: string }) => `${amount} funded and unspent`,
} as const;

export const GOAL_OWED_COPY = {
  hint: `Spent ahead of funding. Later deposits make it up. ${GOAL_BAR_COPY.legend}`,
} as const;

export const GOAL_OVERSPENT_BAR_COPY = {
  hint: `The bar runs to what was spent. ${GOAL_BAR_COPY.legend}`,
} as const;

export const GOAL_ETA_COPY = {
  etaSource:
    "When it is expected to be funded, from the Ledger's monthly deposits less what its Budgets take.",
  noHistory: "No date until this Ledger has deposits from an earlier month.",
  noRate: "No date: this Ledger's Budgets take all its deposits.",
  placeholder: "—",
  term: "ETA",
} as const;

export const GOAL_CASH_CAP_WARNING_COPY = {
  label: (cashCap: string) =>
    `Above the Ledger's ${cashCap} cash cap, so buying it draws on Investments.`,
} as const;
