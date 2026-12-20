import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

const TIER_LABELS = {
  [ReconciliationAccountTier.Investment]: "Investment",
  [LongTerm]: "Long-term",
  [Reserve]: "Savings",
  [ShortTerm]: "Everyday",
} as const;

export const ACCOUNTS_PAGE_COPY = {
  accountsLabel: "Accounts",
  accountsSublabel: (
    typeCounts: { count: number; tier: ReconciliationAccountTier }[],
  ) =>
    typeCounts
      .map(({ count, tier }) => `${String(count)} ${TIER_LABELS[tier]}`)
      .join(" · "),
  addAccountButton: "+ Add account",
  balanceUnavailable: "Balance unavailable",
  configuredCount: (n: number) => `${String(n)} configured`,
  deleteAriaLabel: (name: string) => `Delete ${name}`,
  deleteButton: "Delete",
  /** Between the account's type and its figures, under its name. */
  detailSeparator: " · ",
  editAriaLabel: (name: string) => `Edit ${name}`,
  editButton: "Edit",
  emptyStateBody: `Organize your cash across three account types: ${TIER_LABELS[ShortTerm]} (checking), ${TIER_LABELS[Reserve]}, and ${TIER_LABELS[LongTerm]} (money market). Investment holdings live on the Investments page. Add your first account to get started.`,
  emptyStateHeading: "No accounts yet",
  headerAddButton: "+",
  loadError: "Couldn't load your accounts. Refresh the page to try again.",
  loading: "Loading accounts…",
  noBalance: "No balance yet",
  /**
   * Why last month's balance is shown: this month's isn't entered yet. Takes
   * month names alone, such as "December" and "November".
   */
  recentBalanceNote: (currentMonth: string, balanceMonth: string) =>
    `${currentMonth}'s balance hasn't been entered yet, so this is ${balanceMonth}'s.`,
  /** A no-break space keeps the bracket on one line. */
  reserve: (amount: string) => `(${amount}\u00a0reserve)`,
  setupSectionHeading: "SETUP",
  /**
   * A balance two or more months old, naming its month in full, such as
   * "October 2026".
   */
  staleBalanceNote: (month: string) =>
    `The latest balance is from ${month}. Enter a newer one before relying on it.`,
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
    "long-term": `${TIER_LABELS[LongTerm]} (e.g. money market)`,
    reserve: `${TIER_LABELS[Reserve]} (e.g. a savings account)`,
    "short-term": `${TIER_LABELS[ShortTerm]} (e.g. checking)`,
  },
  typePlaceholder: "Select a type…",
  typeRequiredError: "Account type is required.",
} as const;
