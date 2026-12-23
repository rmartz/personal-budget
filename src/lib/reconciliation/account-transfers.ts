import type { AccountTarget } from "@/lib/reconciliation/account-target-types";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";
import type { AccountTrade } from "@/lib/reconciliation/trade-settlements";

/** Cash to move from one account to another; one end is the primary account. */
export interface AccountTransfer {
  amount: number;
  fromAccountId: string;
  toAccountId: string;
}

export interface AccountTransferInputs {
  accountBalances: Record<string, number | undefined>;
  accountTargets: AccountTarget[];
  primaryAccountId: string;
  /**
   * The trade by the account each part settles through: a buy (+) leaves it
   * and a sale (−) adds to it before any transfer.
   */
  tradeSettlements: AccountTrade[];
}

/**
 * Moves each account to its target through the primary account: every other
 * account sends what it holds above its target to the primary account, or
 * receives what it lacks from it, so each makes at most one transfer. The
 * primary account ends on whatever is left, which is its own target whenever
 * the targets add up to the cash after the trade.
 */
export function calculateAccountTransfers({
  accountBalances,
  accountTargets,
  primaryAccountId,
  tradeSettlements,
}: AccountTransferInputs): AccountTransfer[] {
  return accountTargets
    .filter(({ accountId }) => accountId !== primaryAccountId)
    .flatMap(({ accountId, target }) => {
      const balance =
        dollarsToWholeCents(accountBalances[accountId] ?? 0) -
        dollarsToWholeCents(
          tradeSettlements.find((t) => t.accountId === accountId)?.amount ?? 0,
        );
      const change = dollarsToWholeCents(target) - balance;
      if (change === 0) return [];
      return [
        change > 0
          ? {
              amount: change / 100,
              fromAccountId: primaryAccountId,
              toAccountId: accountId,
            }
          : {
              amount: -change / 100,
              fromAccountId: accountId,
              toAccountId: primaryAccountId,
            },
      ];
    });
}
