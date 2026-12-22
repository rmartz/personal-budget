import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  type EnteredDepositKind,
} from "@/lib/firebase/schema/budget-ledger-transactions";

type DepositKindFields = Pick<
  BudgetLedgerTransaction,
  "goalId" | "kind" | "transferId" | "type"
>;

/**
 * Throws if `tx` has a deposit kind (#849) but is not a plain deposit: an
 * expense, either half of a goal transfer, or a deposit earmarked for a goal,
 * which is already left out of the deposit rate.
 */
function assertKindOnPlainDeposit(tx: DepositKindFields): void {
  if (tx.kind === undefined) return;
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

/**
 * Throws if a caller asks for a kind it can't give: only the app writes a
 * starting balance (#849) or an investment move (#1137). The types already rule it out; this also stops a
 * caller that got past them.
 */
function assertEnteredKind(kind: string | null | undefined): void {
  if (kind === "startingBalance") {
    throw new Error("A starting balance can't be entered as a deposit");
  }
  if (kind === "investmentMove") {
    throw new Error("An investment move can't be entered as a deposit");
  }
}

/**
 * Throws if a new transaction's kind is one a caller can't give, or it is
 * not a plain deposit (`assertKindOnPlainDeposit`). The forms offer the
 * one-off mark only on a plain deposit; this keeps another caller from
 * storing it.
 */
export function assertDepositKindAllowed(
  tx: Omit<DepositKindFields, "kind"> & { kind?: EnteredDepositKind },
): void {
  assertEnteredKind(tx.kind);
  assertKindOnPlainDeposit(tx);
}

/** The kind and earmark fields of an edit, as `TransactionEdit` has them. */
interface DepositKindEdit {
  earmarkGoalId?: string | null;
  kind?: EnteredDepositKind | null;
}

/**
 * Throws if an edit asks for a kind a caller can't give, or if an edit that
 * sets or clears the kind or the earmark would leave `current` with a kind
 * where `assertKindOnPlainDeposit` refuses it, or would change a starting
 * balance's kind or earmark. An edit that changes neither is left alone, so a
 * record stored with both stays editable.
 */
export function assertDepositKindEdit(
  current: DepositKindFields,
  { earmarkGoalId, kind }: DepositKindEdit,
): void {
  assertEnteredKind(kind);
  if (kind === undefined && earmarkGoalId === undefined) return;
  // Its invested part counts only while it is a starting balance (#849).
  if (current.kind === "startingBalance") {
    throw new Error("A starting balance stays one-off and for no goal");
  }
  assertKindOnPlainDeposit({
    type: current.type,
    transferId: current.transferId,
    goalId:
      earmarkGoalId === undefined
        ? current.goalId
        : (earmarkGoalId ?? undefined),
    kind: kind === undefined ? current.kind : (kind ?? undefined),
  });
}
