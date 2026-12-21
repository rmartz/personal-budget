import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
  type EnteredDepositKind,
  isOneOffDeposit,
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
 * marked or unmarked; an expense, either half of a goal transfer and a
 * starting balance, which is always one-off (#849), never.
 */
export function oneOffChoiceFor(
  tx: Pick<BudgetLedgerTransaction, "kind" | "transferId" | "type">,
): OneOffChoice {
  return tx.type === BudgetLedgerTransactionType.Deposit &&
    tx.transferId === undefined &&
    tx.kind !== "startingBalance"
    ? { offersOneOff: true, initialOneOff: isOneOffDeposit(tx) }
    : {};
}

interface EditOneOffInput {
  offersOneOff: boolean;
  /** Whether the box is checked. */
  oneOff: boolean;
  initialOneOff: boolean;
  /** The choice "For" shows, "" for all goals. */
  shownGoalId: string;
  /** The goal the deposit is for as stored, "" for all goals. */
  initialGoalId: string;
  /** Whether the dialog offers goals; not while they load or fail to. */
  offersGoals: boolean;
}

export interface EditOneOff {
  /**
   * Whether the checkbox shows: hidden while "For" names a goal, or while
   * no goals are offered for a deposit stored for one.
   */
  showsOneOff: boolean;
  /** What the save writes: nothing unless the mark changed. */
  kindEdit: { kind?: EnteredDepositKind | null };
}

/**
 * Whether an edited deposit is one-off (#849). A deposit for one goal never
 * is, as an earmark is already left out of projections, so the mark clears
 * once "For" names a goal. Without the goals (still loading, or their read
 * failed) "For" shows all goals even for an earmarked deposit, so the mark
 * stays hidden there too. The mark is written only when it changes:
 * `"oneOff"` to set it, `null` to clear it. The service refuses the same
 * (`assertDepositKindEdit`).
 */
export function editOneOffOf({
  offersOneOff,
  oneOff,
  initialOneOff,
  shownGoalId,
  initialGoalId,
  offersGoals,
}: EditOneOffInput): EditOneOff {
  const showsOneOff =
    offersOneOff && shownGoalId === "" && (offersGoals || initialGoalId === "");
  const next = showsOneOff && oneOff;
  return {
    showsOneOff,
    kindEdit:
      !offersOneOff || next === initialOneOff
        ? {}
        : { kind: next ? "oneOff" : null },
  };
}
