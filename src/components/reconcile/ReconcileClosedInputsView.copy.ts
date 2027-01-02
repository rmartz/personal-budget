import { BILLS_NAME_COPY } from "@/components/bills/copy";

export const RECONCILE_CLOSED_INPUTS_VIEW_COPY = {
  accountsHeading: "Account balances",
  alreadyInvestedLabel: "Already invested this month",
  alreadySoldLabel: "Already sold this month",
  assumedTotalHint: "The month counted the statement balance.",
  /** Since #1291, the payments dated in the month. */
  billsHeading: BILLS_NAME_COPY.full,
  cardsHeading: "Credit cards",
  estimatedHoldingHint: "The month counted the last value plus trades since.",
  estimatedMarker: "est.",
  /** A month closed before #1291, whose rows were monthly amounts. */
  expensesHeading: "Bill amounts",
  holdingsHeading: "Investment balances",
  notEntered: "Not entered",
  statementBalanceLabel: "Statement",
  totalBalanceLabel: "Total",
} as const;
