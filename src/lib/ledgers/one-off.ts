import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/**
 * Throws if `tx` is marked one-off (#849) but is not a plain deposit: an
 * expense, either half of a goal transfer, or a deposit earmarked for a goal,
 * which is already left out of the deposit rate. The forms offer the mark
 * only on a plain deposit; this keeps another caller from storing it.
 */
export function assertOneOffAllowed(
  tx: Pick<
    BudgetLedgerTransaction,
    "goalId" | "oneOff" | "transferId" | "type"
  >,
): void {
  if (tx.oneOff !== true) return;
  if (tx.type !== BudgetLedgerTransactionType.Deposit) {
    throw new Error("Only a deposit can be one-off");
  }
  if (tx.transferId !== undefined) {
    throw new Error("A goal transfer can't be one-off");
  }
  if (tx.goalId !== undefined) {
    throw new Error("A deposit earmarked for a goal can't also be one-off");
  }
}

/** The one-off and earmark fields of an edit, as `TransactionEdit` has them. */
interface OneOffEdit {
  earmarkGoalId?: string | null;
  oneOff?: true | null;
}

/**
 * Throws if an edit that sets or clears the one-off mark or the earmark
 * would leave `current` marked one-off where `assertOneOffAllowed` refuses
 * it. An edit that changes neither is left alone, so a record stored with
 * both stays editable.
 */
export function assertOneOffEdit(
  current: Pick<
    BudgetLedgerTransaction,
    "goalId" | "oneOff" | "transferId" | "type"
  >,
  { earmarkGoalId, oneOff }: OneOffEdit,
): void {
  if (oneOff === undefined && earmarkGoalId === undefined) return;
  assertOneOffAllowed({
    type: current.type,
    transferId: current.transferId,
    goalId:
      earmarkGoalId === undefined
        ? current.goalId
        : (earmarkGoalId ?? undefined),
    oneOff: oneOff === undefined ? current.oneOff : (oneOff ?? undefined),
  });
}
