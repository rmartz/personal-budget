import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** The one-off mark the edit dialog offers (#849). */
export interface OneOffChoice {
  /** Whether the dialog offers the mark at all: only on a plain deposit. */
  offersOneOff?: boolean;
  /** Whether the deposit is one-off as stored. */
  initialOneOff?: boolean;
}

/**
 * The edit dialog's one-off props for a transaction: a plain deposit can be
 * marked or unmarked; an expense and either half of a goal transfer never.
 */
export function oneOffChoiceFor(
  tx: Pick<BudgetLedgerTransaction, "oneOff" | "transferId" | "type">,
): OneOffChoice {
  return tx.type === BudgetLedgerTransactionType.Deposit &&
    tx.transferId === undefined
    ? { offersOneOff: true, initialOneOff: tx.oneOff === true }
    : {};
}

interface EditOneOffInput {
  offersOneOff: boolean;
  /** Whether the box is checked. */
  oneOff: boolean;
  initialOneOff: boolean;
  /** The choice "For" shows, "" for all goals. */
  shownGoalId: string;
}

export interface EditOneOff {
  /** Whether the checkbox shows: hidden while "For" names a goal. */
  showsOneOff: boolean;
  /** What the save writes: nothing unless the mark changed. */
  oneOffEdit: { oneOff?: true | null };
}

/**
 * Whether an edited deposit is one-off (#849). A deposit for one goal never
 * is, as an earmark is already left out of projections, so the mark clears
 * once "For" names a goal. The mark is written only when it changes: `true`
 * to set it, `null` to clear it. The service refuses the same
 * (`assertOneOffEdit`).
 */
export function editOneOffOf({
  offersOneOff,
  oneOff,
  initialOneOff,
  shownGoalId,
}: EditOneOffInput): EditOneOff {
  const showsOneOff = offersOneOff && shownGoalId === "";
  const next = showsOneOff && oneOff;
  return {
    showsOneOff,
    oneOffEdit:
      !offersOneOff || next === initialOneOff
        ? {}
        : { oneOff: next ? true : null },
  };
}
