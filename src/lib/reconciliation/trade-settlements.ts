import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** What one cash account pays into (+) or receives from (−) the trade. */
export interface AccountTrade {
  accountId: string;
  amount: number;
}

/** A holding's part of the trade and the account it settles through. */
export interface TradeShare {
  amount: number;
  settlementAccountId?: string;
}

export interface TradeSettlementInputs {
  accounts: Pick<ReconciliationAccount, "id">[];
  /** Settles a share with no account, or one naming an account that is gone. */
  defaultAccountId: string;
  shares: TradeShare[];
  /** The whole trade: a buy (+) or a sale (−). */
  total: number;
}

/**
 * The trade split by the cash account each share settles through, in whole
 * cents, in the accounts' order. The amounts add up to the whole trade: what
 * no share names settles through the default account, and a cent of rounding
 * goes to the largest part. Accounts with nothing to settle are left out.
 */
export function tradeSettlements({
  accounts,
  defaultAccountId,
  shares,
  total,
}: TradeSettlementInputs): AccountTrade[] {
  // Summed in dollars, then rounded once per account.
  const dollars = new Map<string, number>();
  for (const { amount, settlementAccountId } of shares) {
    const id = accounts.some((a) => a.id === settlementAccountId)
      ? (settlementAccountId ?? defaultAccountId)
      : defaultAccountId;
    dollars.set(id, (dollars.get(id) ?? 0) + amount);
  }
  const cents = new Map(
    [...dollars].map(([id, amount]) => [id, dollarsToWholeCents(amount)]),
  );
  const totalCents = dollarsToWholeCents(total);
  const settled = [...cents.values()].reduce((sum, c) => sum + c, 0);
  const left = totalCents - settled;
  // Less than a cent per share is rounding; more is the trade no share covers.
  const largest = [...cents].reduce<[string, number] | undefined>(
    (best, entry) =>
      best === undefined || Math.abs(entry[1]) > Math.abs(best[1])
        ? entry
        : best,
    undefined,
  );
  const leftTo =
    largest !== undefined && Math.abs(left) <= shares.length
      ? largest[0]
      : defaultAccountId;
  cents.set(leftTo, (cents.get(leftTo) ?? 0) + left);
  return accounts.flatMap(({ id }) => {
    const amount = cents.get(id) ?? 0;
    return amount === 0 ? [] : [{ accountId: id, amount: amount / 100 }];
  });
}
