import {
  type AccountTargetInputs,
  calculateAccountTargets,
} from "@/lib/reconciliation/account-targets";
import { calculateAccountTransfers } from "@/lib/reconciliation/account-transfers";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";

/**
 * The month's per-account figures: each account's target and the transfers
 * through the primary account that reach them. It runs after the tier
 * engine and changes none of its figures. The primary is always inferred until
 * there is a setting to choose it.
 */
export function calculateAccountPlan(
  inputs: AccountTargetInputs & { recommendedInvestment: number },
): Pick<
  ReconciliationResult,
  | "accountTargets"
  | "accountTransfers"
  | "primaryAccountId"
  | "primaryInferred"
  | "tradeAccountId"
> {
  const { accountTargets, primaryAccountId, tradeAccountId } =
    calculateAccountTargets(inputs);
  return {
    accountTargets,
    accountTransfers: calculateAccountTransfers({
      accountBalances: inputs.accountBalances,
      accountTargets,
      primaryAccountId,
      recommendedInvestment: inputs.recommendedInvestment,
      tradeAccountId,
    }),
    primaryAccountId,
    primaryInferred: true,
    tradeAccountId,
  };
}
