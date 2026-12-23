export const RECONCILE_VIEW_COPY = {
  actionAddExpense: "Add expense",
  inputsHeading: "Inputs",
  loadError: "Couldn't load your reconciliation data. Refresh to try again.",
  loading: "Loading…",
  missingBalances: ({ count }: { count: number }) =>
    count === 1
      ? "Enter 1 balance to see this month's plan."
      : `Enter ${String(count)} balances to see this month's plan.`,
  pageHeading: "Reconcile",
  tagline: "Where the money is, and where it should go.",
} as const;
