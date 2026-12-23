import type {
  AllocationAccount,
  AllocationResult,
} from "@/lib/reconciliation/allocation-distribution";
import { normalizeTargets } from "@/lib/reconciliation/allocation-validation";

/**
 * Splits a recommended sale across holdings (#1193), the counterpart of
 * `distributeInvestmentAllocation` for a buy. `allocatedAmount` is what to
 * sell of each holding, as a positive amount.
 *
 * For a sale S from holdings worth T in all:
 * - Each holding's ideal is its target share of T − S, the total after the
 *   sale.
 * - Its excess is how far its balance is above that ideal.
 * - S is sold from the holdings with an excess, in proportion to their excess.
 * - Any of S beyond the total excess is sold from every holding in proportion
 *   to what it still holds.
 *
 * Since the ideals add up to T − S, the total excess is the sale plus how far
 * the other holdings are below their ideals: it covers the sale, so the last
 * step only guards rounding and targets left just off 100%. No holding sells
 * more than it holds; a sale of T or more sells all of every holding.
 *
 * Targets are taken as shares of all the targets (`normalizeTargets`).
 * Returns an empty array for an empty input.
 */
export function distributeInvestmentSale(
  targetedAccounts: AllocationAccount[],
  saleAmount: number,
): AllocationResult[] {
  if (targetedAccounts.length === 0) return [];
  const accounts = normalizeTargets(targetedAccounts);
  const balances = accounts.map((a) => Math.max(0, a.currentBalance));
  const total = balances.reduce((sum, balance) => sum + balance, 0);
  const sale = Math.min(Math.max(0, saleAmount), total);
  const after = total - sale;

  const excesses = accounts.map((account, i) =>
    Math.max(0, (balances[i] ?? 0) - (account.targetPercent / 100) * after),
  );
  const totalExcess = excesses.reduce((sum, excess) => sum + excess, 0);
  const fromExcess = Math.min(sale, totalExcess);
  const rest = sale - fromExcess;
  // What each holding still holds once its share of the excess is sold.
  const remaining = balances.map(
    (balance, i) =>
      balance -
      (totalExcess > 0 ? ((excesses[i] ?? 0) / totalExcess) * fromExcess : 0),
  );
  const totalRemaining = remaining.reduce((sum, value) => sum + value, 0);

  return accounts.map((account, i) => {
    const balance = balances[i] ?? 0;
    const sold = balance - (remaining[i] ?? 0);
    const extra =
      rest > 0 && totalRemaining > 0
        ? ((remaining[i] ?? 0) / totalRemaining) * rest
        : 0;
    return {
      accountId: account.accountId,
      allocatedAmount: Math.min(balance, sold + extra),
    };
  });
}
