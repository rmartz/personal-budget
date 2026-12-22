import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

const TIER_LABELS = {
  [LongTerm]: "Long-term",
  [Reserve]: "Savings",
  [ShortTerm]: "Everyday",
} as const;

/** The header button's label, which the empty state names. */
const ADD_ACCOUNT = "Add account";

export const ACCOUNTS_PAGE_COPY = {
  accountsLabel: "Accounts",
  accountsSublabel: (
    typeCounts: { count: number; tier: ReconciliationAccountTier }[],
  ) =>
    typeCounts
      .map(({ count, tier }) => `${String(count)} ${TIER_LABELS[tier]}`)
      .join(" · "),
  addAccountButton: ADD_ACCOUNT,
  addCreditCardButton: "Add credit card",
  /** Record before this month has a balance, Update once it has one. */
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
  }) => (isRecorded ? `Update ${name} balance` : `Record ${name} balance`),
  balanceLabel: "Balance",
  balanceUnavailable: "Balance unavailable",
  configuredCount: (n: number) => `${String(n)} configured`,
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  /** Between the account's type and its figures, under its name. */
  detailSeparator: " · ",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyStateBody: `Organize your cash across three account types: ${TIER_LABELS[ShortTerm]} (checking), ${TIER_LABELS[Reserve]}, and ${TIER_LABELS[LongTerm]} (money market). Investment holdings live on the Investments page. Add your first one with “${ADD_ACCOUNT}” above.`,
  emptyStateHeading: "No accounts yet",
  loadError: "Couldn't load your accounts. Refresh the page to try again.",
  loading: "Loading accounts…",
  noBalance: "No balance yet",
  /** Last month's balance, shown because this month's isn't entered yet. */
  recentBalanceNote: "Balance from previous month",
  /** A no-break space keeps the bracket on one line. */
  reserve: (amount: string) => `(${amount}\u00a0reserve)`,
  setupSectionHeading: "SETUP",
  /**
   * A balance two or more months old, naming its month in full, such as
   * "October 2026".
   */
  staleBalanceNote: (month: string) =>
    `Balance from ${month}, missing recent data`,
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
  retryButton: "Try again",
  startingBalanceHint:
    "What the account holds now. It becomes this month's balance on Reconcile, where you can change it.",
  startingBalanceLabel: "Starting balance",
  submitButton: "Add account",
  submitError: "Failed to add account. Please try again.",
  title: "New Account",
  typeLabel: "Account Type",
  typeOptions: {
    "long-term": `${TIER_LABELS[LongTerm]} (e.g. money market)`,
    reserve: `${TIER_LABELS[Reserve]} (e.g. a savings account)`,
    "short-term": `${TIER_LABELS[ShortTerm]} (e.g. checking)`,
  },
  typePlaceholder: "Select a type…",
  typeRequiredError: "Account type is required.",
  unclearError:
    "We couldn't confirm the account was added. Try again to finish adding it, or cancel.",
} as const;
