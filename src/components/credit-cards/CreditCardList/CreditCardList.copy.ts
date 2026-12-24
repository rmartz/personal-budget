export const CREDIT_CARD_LIST_COPY = {
  /** Record before this month has a balance, Update once either is in. */
  balanceActionAriaLabel: ({
    isRecorded,
    name,
  }: {
    isRecorded: boolean;
    name: string;
  }) =>
    isRecorded ? `Update balance of ${name}` : `Record balance of ${name}`,
  balanceActionButton: ({ isRecorded }: { isRecorded: boolean }) =>
    isRecorded ? "Update balance" : "Record balance",
  balanceDialogTitle: ({
    isRecorded,
    name,
  }: {
    isRecorded: boolean;
    name: string;
  }) => (isRecorded ? `Update ${name} balances` : `Record ${name} balances`),
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyState: "No credit cards yet.",
  heading: "CREDIT CARDS",
  loadError: "Couldn't load your credit cards. Refresh the page to try again.",
  loading: "Loading credit cards…",
  statementBalanceLabel: "Statement balance",
  /** The latest statement balance on the card's row. */
  statementFigure: ({ amount }: { amount: string }) => `Statement ${amount}`,
  totalBalanceHint: "A blank total counts as the statement balance.",
  totalBalanceLabel: "Total balance",
  /** The latest total on the card's row, shown when it differs. */
  totalFigure: ({ amount }: { amount: string }) => `Total ${amount}`,
} as const;
