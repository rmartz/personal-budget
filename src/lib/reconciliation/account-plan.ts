import type { AccountTargetInputs } from "@/lib/reconciliation/account-target-types";
import { calculateAccountTargets } from "@/lib/reconciliation/account-targets";
import { calculateAccountTransfers } from "@/lib/reconciliation/account-transfers";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

/**
 * The month's per-account figures: each account's target and the transfers
 * through the primary account that reach them. It runs after the tier
 * engine and changes none of its figures. The primary is the one chosen on
 * Accounts, else inferred (#1212).
 */
export function calculateAccountPlan(
  inputs: AccountTargetInputs,
): Pick<
  ReconciliationResult,
  | "accountTargets"
  | "accountTransfers"
  | "primaryAccountId"
  | "primaryInferred"
  | "tradeAccountId"
  | "tradeSettlements"
> {
  const {
    accountTargets,
    primaryAccountId,
    primaryInferred,
    settledBeforeTransfers,
    tradeAccountId,
    tradeSettlements,
  } = calculateAccountTargets(inputs);
  return {
    accountTargets,
    accountTransfers: calculateAccountTransfers({
      accountBalances: inputs.accountBalances,
      accountTargets,
      primaryAccountId,
      tradeSettlements: settledBeforeTransfers,
    }),
    primaryAccountId,
    primaryInferred,
    tradeAccountId,
    // An empty list reads back absent from a closed month, so a month with no
    // trade stores none.
    ...(tradeSettlements.length > 0 ? { tradeSettlements } : {}),
  };
}
