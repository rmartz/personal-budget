import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * What naming a goal in `goalId` means for a transaction:
 * - `purchase`: an expense that bought the goal;
 * - `transferOut`, `transferIn`: the halves of a moved goal's funding
 *   transfer, which share a `transferId`. The half going out spends the
 *   funding of the record the goal left behind, as a purchase would; the half
 *   coming in funds the goal alone;
 * - `earmark`: a deposit the user pointed at the goal. It funds the goal
 *   first, and what the goal can't take is shared as any deposit is.
 */
export type GoalLink =
  | { kind: "earmark" | "purchase"; goalId: string }
  | { kind: "transferIn" | "transferOut"; goalId: string; transferId: string };

/** The goal a transaction names and why, or `undefined` if it names none. */
export function goalLinkOf(
  tx: Pick<BudgetLedgerTransaction, "goalId" | "transferId" | "type">,
): GoalLink | undefined {
  const { goalId, transferId } = tx;
  if (goalId === undefined) return undefined;
  const isDeposit = tx.type === BudgetLedgerTransactionType.Deposit;
  return transferId === undefined
    ? { kind: isDeposit ? "earmark" : "purchase", goalId }
    : { kind: isDeposit ? "transferIn" : "transferOut", goalId, transferId };
}

/**
 * Whether a transaction is an expense that bought goal `goalId`: not a
 * deposit earmarked for it, nor either half of its funding transfer.
 */
export function isPurchaseOf(
  tx: Pick<BudgetLedgerTransaction, "goalId" | "transferId" | "type">,
  goalId: string,
): boolean {
  const link = goalLinkOf(tx);
  return link?.kind === "purchase" && link.goalId === goalId;
}

/**
 * Whether a transaction is half of a moved goal's funding transfer: the
 * expense that took it out of the old ledger, or the deposit that brought it
 * in to the new one. The two share a `transferId` and are never edited or
 * deleted apart, so neither ledger gains or loses goal money on its own.
 */
export function isGoalTransfer(tx: BudgetLedgerTransaction): boolean {
  const kind = goalLinkOf(tx)?.kind;
  return kind === "transferIn" || kind === "transferOut";
}
