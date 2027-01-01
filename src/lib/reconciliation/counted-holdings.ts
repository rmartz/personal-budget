import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";
import { holdingsAfterRecorded } from "@/lib/reconciliation/recorded-trade-cash";

/**
 * Each holding's balance as the month counts it: the one entered, with the
 * trades of it recorded since (#1210), or else its estimate, which already
 * counts them (#1202).
 */
export function countedHoldings(
  inputs: Pick<
    ReconciliationInputs,
    | "estimatedHoldingBalances"
    | "holdingBalances"
    | "holdingEnteredAt"
    | "holdings"
    | "recordedTradesThisMonth"
  >,
) {
  const enteredHoldings = holdingsAfterRecorded(
    inputs.holdingBalances,
    inputs.holdingEnteredAt ?? {},
    inputs.recordedTradesThisMonth ?? [],
  );
  const estimatedHoldingIds = inputs.holdings
    .filter(
      ({ id }) =>
        inputs.holdingBalances[id] === undefined &&
        inputs.estimatedHoldingBalances?.[id] !== undefined,
    )
    .map(({ id }) => id);
  const holdingBalances: Record<string, number | undefined> = {
    ...enteredHoldings.balances,
    ...Object.fromEntries(
      estimatedHoldingIds.map((id) => [
        id,
        inputs.estimatedHoldingBalances?.[id],
      ]),
    ),
  };
  return {
    enteredHoldings,
    /** Which holdings count at their estimate, if any do. */
    estimatedHoldings:
      estimatedHoldingIds.length > 0 ? { estimatedHoldingIds } : {},
    holdingBalances,
  };
}
