import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import type { LatestBalance } from "@/lib/accounts/latest-balances";
import { formatIsoMonthShort } from "@/lib/dates";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";

export type AccountBalances =
  Record<string, LatestBalance> | "unavailable" | undefined;

export interface AccountRowFiguresInput {
  account: ReconciliationAccount;
  /** Undefined while the balances load; "unavailable" when they failed to. */
  balances: AccountBalances;
  /** The user's current month, `YYYY-MM`. */
  currentMonth: string;
}

/**
 * A cash account row's figures: its latest balance, naming the month unless
 * it is the current one, then its reserve. A cash account without a reserve shows
 * $0, which is how much it counts as.
 */
export function accountRowFigures({
  account,
  balances,
  currentMonth,
}: AccountRowFiguresInput): string {
  const latest =
    typeof balances === "object" ? balances[account.id] : undefined;
  const isCash = CASH_TIERS.has(account.tier);
  // Only cash accounts take balances: Investment accounts hold holdings.
  const balance =
    !isCash || balances === undefined
      ? undefined
      : balances === "unavailable"
        ? ACCOUNTS_PAGE_COPY.balanceUnavailable
        : latest === undefined
          ? ACCOUNTS_PAGE_COPY.noBalance
          : latest.month === currentMonth
            ? formatCurrency(latest.amount)
            : ACCOUNTS_PAGE_COPY.balanceInMonth(
                formatCurrency(latest.amount),
                formatIsoMonthShort(latest.month),
              );
  const reserve = isCash
    ? ACCOUNTS_PAGE_COPY.reserve(formatCurrency(account.targetFloat ?? 0))
    : undefined;
  return [balance, reserve].filter((part) => part !== undefined).join(" ");
}
