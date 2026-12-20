import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import type { LatestBalance } from "@/lib/accounts/latest-balances";
import { formatIsoMonthLong } from "@/lib/dates";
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

export interface AccountRowFigures {
  /** The latest balance, or what stands in for it; absent while loading. */
  balance?: string;
  /** The reserve, in brackets; absent for an Investment account. */
  reserve?: string;
  /**
   * Set when the balance is from an earlier month than the current one: why
   * it is shown, naming that month.
   */
  staleNote?: string;
}

/**
 * A cash account row's figures: its latest balance, with a note when that is
 * from an earlier month, then its reserve. A cash account without a reserve
 * shows $0, which is how much it counts as. Investment accounts hold holdings,
 * so they get neither.
 */
export function accountRowFigures({
  account,
  balances,
  currentMonth,
}: AccountRowFiguresInput): AccountRowFigures {
  if (!CASH_TIERS.has(account.tier)) return {};
  const reserve = ACCOUNTS_PAGE_COPY.reserve(
    formatCurrency(account.targetFloat ?? 0),
  );
  if (balances === undefined) return { reserve };
  if (balances === "unavailable") {
    return { balance: ACCOUNTS_PAGE_COPY.balanceUnavailable, reserve };
  }
  const latest = balances[account.id];
  if (latest === undefined) {
    return { balance: ACCOUNTS_PAGE_COPY.noBalance, reserve };
  }
  return {
    balance: formatCurrency(latest.amount),
    reserve,
    staleNote:
      latest.month === currentMonth
        ? undefined
        : ACCOUNTS_PAGE_COPY.staleBalanceNote(formatIsoMonthLong(latest.month)),
  };
}
