import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";

/** Last month's values that /reconcile hints beside this month's inputs. */
export interface PastMonthValues {
  /** Each card's statement balance, by card id. */
  statementBalances: Record<string, number>;
}

/**
 * The values a month had, for the next month to show as hints. A closed month
 * reads from its snapshot, which keeps what the month counted; an open one, or
 * one whose snapshot can't be read, from its stored inputs. Bills have no hint:
 * each payment comes from its Ledger with an amount (#1291).
 */
export function pastMonthValues(
  reconciliation: Reconciliation | null | undefined,
): PastMonthValues {
  if (!reconciliation) return { statementBalances: {} };
  const { closed } = reconciliation;
  if (closed) {
    return {
      statementBalances: Object.fromEntries(
        closed.cards.flatMap((c) =>
          c.statementBalance === undefined ? [] : [[c.id, c.statementBalance]],
        ),
      ),
    };
  }
  return {
    statementBalances: Object.fromEntries(
      Object.entries(reconciliation.cardBalances).flatMap(([id, b]) =>
        b.statementBalance === undefined ? [] : [[id, b.statementBalance]],
      ),
    ),
  };
}
