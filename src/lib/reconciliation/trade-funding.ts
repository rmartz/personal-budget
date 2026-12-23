import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { AccountTransfer } from "@/lib/reconciliation/account-transfers";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

/**
 * Whether Long-term cash covers the recommended buy it settles: as it is, only
 * once the recommended transfers are made, not even then, or not at all because
 * nothing can be moved in.
 */
export type BuyFunding =
  "afterTransfers" | "covered" | "short" | "shortAfterTransfers";

type TradeFigures = Pick<
  ReconciliationResult,
  | "cashBalances"
  | "recommendedInvestment"
  | "recordedSettlements"
  | "tierTransfers"
>;

/** What the recorded trades the balances don't include yet moved, net. */
function recordedNet(
  recordedSettlements: TradeFigures["recordedSettlements"] = [],
): number {
  return recordedSettlements.reduce((sum, { amount }) => sum + amount, 0);
}

export function buyFunding({
  cashBalances,
  recommendedInvestment,
  recordedSettlements,
  tierTransfers,
}: TradeFigures): BuyFunding {
  // Long-term cash after the recorded trades, which the tier transfers take
  // from it (#1210).
  const missing = toCents(
    recommendedInvestment -
      (cashBalances.longTerm - recordedNet(recordedSettlements)),
  );
  if (missing <= 0) return "covered";

  // Long-term gives nothing away while it holds less than the buy.
  const transferredIn = tierTransfers
    .filter(({ to }) => to === ReconciliationAccountTier.LongTerm)
    .reduce((sum, { amount }) => sum + amount, 0);
  if (transferredIn === 0) return "short";
  return toCents(missing - transferredIn) <= 0
    ? "afterTransfers"
    : "shortAfterTransfers";
}

/**
 * Whether the recommended transfers need cash the sale brings in. Long-term
 * cash counts after the recorded trades its balances don't include yet
 * (#1210), as the tier transfers take them.
 */
export function transfersNeedSale({
  cashBalances,
  recordedSettlements,
  tierTransfers,
}: Pick<
  ReconciliationResult,
  "cashBalances" | "recordedSettlements" | "tierTransfers"
>): boolean {
  const transferredOut = tierTransfers
    .filter(({ from }) => from === ReconciliationAccountTier.LongTerm)
    .reduce((sum, { amount }) => sum + amount, 0);
  return (
    transferredOut > 0 &&
    toCents(
      transferredOut -
        (cashBalances.longTerm - recordedNet(recordedSettlements)),
    ) > 0
  );
}

/**
 * Whether one account covers its part of the buy (#1186), by the same rule
 * as `buyFunding`: as it is, only once the transfers into it are made, not
 * even then, or not at all because nothing is moved in.
 */
export function accountBuyFunding({
  accountId,
  amount,
  balance,
  transfers,
}: {
  accountId: string;
  /** Its part of the buy. */
  amount: number;
  /** Its entered balance. */
  balance: number;
  transfers: AccountTransfer[];
}): BuyFunding {
  const missing = toCents(amount - balance);
  if (missing <= 0) return "covered";
  const transferredIn = transfers
    .filter(({ toAccountId }) => toAccountId === accountId)
    .reduce((sum, t) => sum + t.amount, 0);
  if (transferredIn === 0) return "short";
  return toCents(missing - transferredIn) <= 0
    ? "afterTransfers"
    : "shortAfterTransfers";
}
