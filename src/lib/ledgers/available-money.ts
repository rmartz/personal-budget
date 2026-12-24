import type { LedgerGoalFunding } from "@/lib/goal-ledger-funding-result";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * The money a ledger really has free: the replay's unassigned money (which
 * no goal holds) less what every goal has spent beyond its funding. An
 * overspent goal still owes its whole shortfall and is repaid by later
 * deposits, so the ledger must not offer that money as free in the
 * meantime. Every feature that hands out or shows free ledger money reads
 * this one figure: the ledger page, a new goal's "Already saved", a new
 * budget's starting funds and the reconciliation surplus step. Negative
 * when goals hold, or owe, more than the ledger has.
 */
export function availableLedgerMoney({
  owed,
  unassigned,
}: Pick<LedgerGoalFunding, "owed" | "unassigned">): number {
  const owedTotal = Object.values(owed).reduce(
    (sum, amount) => sum + amount,
    0,
  );
  return toCents(unassigned - owedTotal) || 0;
}
