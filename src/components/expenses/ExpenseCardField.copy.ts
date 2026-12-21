import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";

const EVERYDAY =
  ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.ShortTerm];
const SAVINGS =
  ACCOUNTS_PAGE_COPY.tierLabels[ReconciliationAccountTier.Reserve];

export const EXPENSE_CARD_FIELD_COPY = {
  addCardFirst:
    "If it's paid with a credit card, add the card on the Accounts page first, then edit this expense. If it stands in for a card's bill, add the card and delete this expense.",
  cardsNotLoaded:
    "Your credit cards haven't loaded. If this expense is charged to one, wait for them or refresh the page before saving.",
  hint: "An expense charged to a card isn't counted separately, because the card's balances already include it.",
  label: "Charged to a credit card",
  noCard: "No",
  /** For an expense with an older setting that saving replaces. */
  replacedTypeNotes: {
    [ReconciliationExpenseType.NotSetAside]: `This expense isn't counted now. When you save, it will count toward ${EVERYDAY} unless it's charged to a card.`,
    [ReconciliationExpenseType.RunningBalance]: `This expense counts toward ${SAVINGS} now. When you save, it will count toward ${EVERYDAY} unless it's charged to a card.`,
    [ReconciliationExpenseType.StatementBalance]: undefined,
  },
} as const;
