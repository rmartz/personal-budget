import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * What naming a goal in `goalId` means for a transaction:
 * - `purchase`: an expense that bought the goal;
 * - `transferOut`, `transferIn`: the halves of a moved goal's funding
 *   transfer, which share a `transferId`;
 * - `earmark`: a deposit the user pointed at the goal.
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
 * Whether a transaction is an expense that bought one of the ledger's savings
 * goals: an expense that names its goal in `goalId`. Goal funding's deposit
 * rate leaves these out, so fulfilling goals does not drag the projected rate
 * toward zero; balances still count them. A deposit is never one, even with a
 * `goalId` (see `isGoalTransferIn` and `isGoalEarmark`). A moved goal's
 * transfer out (`isGoalTransfer`) matches too: it spends the funding of the
 * record the goal left behind, the way a purchase would, so count it apart
 * from purchases wherever the two must differ.
 */
export function isGoalPurchase(tx: BudgetLedgerTransaction): boolean {
  const kind = goalLinkOf(tx)?.kind;
  return kind === "purchase" || kind === "transferOut";
}

/**
 * Whether a transaction is a deposit that brought a savings goal's funding
 * into the ledger: a deposit that names its goal in `goalId` and carries a
 * `transferId`. Moving a goal to another ledger records one, and its funding
 * goes to that goal alone.
 */
export function isGoalTransferIn(tx: BudgetLedgerTransaction): boolean {
  return goalLinkOf(tx)?.kind === "transferIn";
}

/**
 * Whether a transaction is a deposit earmarked for a savings goal: one that
 * names the goal in `goalId` with no `transferId`. It funds that goal first,
 * and what the goal can't take is shared as any deposit is. It never counts
 * toward the deposit rate goal projections use.
 */
export function isGoalEarmark(tx: BudgetLedgerTransaction): boolean {
  return goalLinkOf(tx)?.kind === "earmark";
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
