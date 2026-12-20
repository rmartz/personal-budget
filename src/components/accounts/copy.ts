import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const TIER_LABELS = {
  [ReconciliationAccountTier.Investment]: "Investment",
  [ReconciliationAccountTier.LongTerm]: "Long-term",
  [ReconciliationAccountTier.Reserve]: "Savings",
  [ReconciliationAccountTier.ShortTerm]: "Everyday",
} as const;

export const ACCOUNTS_PAGE_COPY = {
  /** The row's line under the account's name, from its non-empty parts. */
  accountDetail: (tierLabel: string, figures: string) =>
    figures === "" ? tierLabel : `${tierLabel} · ${figures}`,
  accountsLabel: "Accounts",
  accountsSublabel: (
    typeCounts: { count: number; tier: ReconciliationAccountTier }[],
  ) =>
    typeCounts
      .map(({ count, tier }) => `${String(count)} ${TIER_LABELS[tier]}`)
      .join(" · "),
  addAccountButton: "+ Add account",
  balanceInMonth: (amount: string, month: string) => `${amount} in ${month}`,
  balanceUnavailable: "Balance unavailable",
  configuredCount: (n: number) => `${String(n)} configured`,
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyStateBody:
    "Organize your cash across three account types: Everyday (checking), Savings, and Long-term (money market). Investment holdings live on the Investments page. Add your first account to get started.",
  emptyStateHeading: "No accounts yet",
  headerAddButton: "+",
  loadError: "Couldn't load your accounts. Refresh the page to try again.",
  loading: "Loading accounts…",
  noBalance: "No balance yet",
  reserve: (amount: string) => `(${amount} reserve)`,
  setupSectionHeading: "SETUP",
  tierLabels: TIER_LABELS,
  title: "Accounts",
} as const;

export const CREATE_ACCOUNT_DIALOG_COPY = {
  cancelButton: "Cancel",
  monthClosedError:
    "This month has already ended, so its balance can't be set. Check your device's date, or leave the starting balance blank.",
  nameLabel: "Name",
  namePlaceholder: "e.g. Pursue Checking",
  nameRequiredError: "Name is required.",
  startingBalanceHint:
    "Optional. What the account holds now. It becomes this month's balance on Reconcile, where you can change it.",
  startingBalanceLabel: "Starting Balance",
  submitButton: "Add Account",
  submitError: "Failed to add account. Please try again.",
  title: "New Account",
  typeLabel: "Account Type",
  typeOptions: {
    "long-term": "Long-term (e.g. money market)",
    reserve: "Savings (e.g. a savings account)",
    "short-term": "Everyday (e.g. checking)",
  },
  typePlaceholder: "Select a type…",
  typeRequiredError: "Account type is required.",
} as const;
