import {
  type BudgetLedgerTransaction,
  isInvestmentMove,
  isPlainDeposit,
  isPlainExpense,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * Whether a transaction is coloured as money in or money out (#1456): a
 * deposit or an expense of the Ledger's own. A transfer, a move between cash
 * and Investments and a starting balance are `"neutral"`, since no money was
 * earned or spent.
 */
export type MoneyTone = "in" | "neutral" | "out";

export function moneyToneOf(
  tx: Pick<BudgetLedgerTransaction, "kind" | "transferId" | "type">,
): MoneyTone {
  if (tx.kind === "startingBalance" || isInvestmentMove(tx)) return "neutral";
  if (isPlainExpense(tx)) return "out";
  return isPlainDeposit(tx) ? "in" : "neutral";
}

/**
 * The colour of an icon for each tone. Never the only sign of which it is:
 * the icon's shape and a label say it too.
 */
export const MONEY_TONE_TEXT: Record<MoneyTone, string> = {
  in: "text-money-in",
  neutral: "text-muted-foreground",
  out: "text-money-out",
};

/**
 * The light tint of an `alternating-row` for each tone. Neutral stays plain.
 * Don't tint a row that holds amber-700 or green-700 text: on these it falls
 * below WCAG AA.
 */
export const MONEY_TONE_ROW: Record<MoneyTone, string | undefined> = {
  in: "[--row-color:var(--money-in-row)]",
  neutral: undefined,
  out: "[--row-color:var(--money-out-row)]",
};
