import { ReconciliationExpenseType } from "@/lib/firebase/schema/reconciliation-expenses";

/** The wording for expense types, shared by every view that shows one. */
export const EXPENSE_TYPE_COPY = {
  fieldLabel: "Type",
  hints: {
    [ReconciliationExpenseType.RunningBalance]:
      "Card charges that aren't on a statement yet",
    [ReconciliationExpenseType.StatementBalance]:
      "Rent, subscriptions, utilities, your card's statement balance",
  },
  labels: {
    [ReconciliationExpenseType.RunningBalance]: "Due next month",
    [ReconciliationExpenseType.StatementBalance]: "Due this month",
  },
} as const;
