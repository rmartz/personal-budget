import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import type { LatestBalance } from "@/lib/accounts/latest-balances";
import { formatIsoMonthShort } from "@/lib/dates";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";

export interface AccountRowFiguresInput {
  account: ReconciliationAccount;
  /** Undefined while the balances load or when they failed to. */
  balances: Record<string, LatestBalance> | undefined;
  /** The user's current month, `YYYY-MM`. */
  currentMonth: string;
}

/**
 * An account row's figures: its latest balance, naming the month unless it is
 * the current one, then its reserve. A cash account without a reserve shows
 * $0, which is how much it counts as.
 */
export function accountRowFigures({
  account,
  balances,
  currentMonth,
}: AccountRowFiguresInput): string {
  const latest = balances?.[account.id];
  const balance =
    balances === undefined
      ? undefined
      : latest === undefined
        ? ACCOUNTS_PAGE_COPY.noBalance
        : latest.month === currentMonth
          ? formatCurrency(latest.amount)
          : ACCOUNTS_PAGE_COPY.balanceInMonth(
              formatCurrency(latest.amount),
              formatIsoMonthShort(latest.month),
            );
  const reserve = CASH_TIERS.has(account.tier)
    ? ACCOUNTS_PAGE_COPY.reserve(formatCurrency(account.targetFloat ?? 0))
    : undefined;
  return [balance, reserve].filter((part) => part !== undefined).join(" ");
}
