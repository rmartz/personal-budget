import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import type { LatestBalance } from "@/lib/accounts/latest-balances";
import {
  formatIsoMonthLong,
  formatIsoMonthName,
  shiftIsoMonth,
} from "@/lib/dates";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import { CASH_TIERS } from "@/lib/reconciliation/cash-tiers";

export type AccountBalances =
  Record<string, LatestBalance> | "unavailable" | undefined;

/**
 * How current a balance is: recorded for this month (fresh), for last month
 * (recent, normal early in a month), or older (stale, not to act on).
 */
export type BalanceFreshness = "fresh" | "recent" | "stale";

/**
 * How current a balance recorded for `balanceMonth` is in `currentMonth`
 * (both `YYYY-MM`). A month after the current one counts as fresh.
 */
export function balanceFreshness(
  balanceMonth: string,
  currentMonth: string,
): BalanceFreshness {
  if (balanceMonth >= currentMonth) return "fresh";
  return balanceMonth === shiftIsoMonth(currentMonth, -1) ? "recent" : "stale";
}

export interface AccountRowFiguresInput {
  account: ReconciliationAccount;
  /** Undefined while the balances load; "unavailable" when they failed to. */
  balances: AccountBalances;
  /** The user's current month, `YYYY-MM`. */
  currentMonth: string;
}

export interface BalanceNote {
  freshness: Exclude<BalanceFreshness, "fresh">;
  /** Why this balance is shown, naming its month. */
  text: string;
}

export interface AccountRowFigures {
  /** The latest balance, or what stands in for it; absent while loading. */
  balance?: string;
  /** Set when the balance is from an earlier month than the current one. */
  balanceNote?: BalanceNote;
  /** The reserve, in brackets; absent for an Investment account. */
  reserve?: string;
}

function balanceNote(
  balanceMonth: string,
  currentMonth: string,
): BalanceNote | undefined {
  const freshness = balanceFreshness(balanceMonth, currentMonth);
  if (freshness === "fresh") return undefined;
  return {
    freshness,
    text:
      freshness === "recent"
        ? ACCOUNTS_PAGE_COPY.recentBalanceNote(
            formatIsoMonthName(currentMonth),
            formatIsoMonthName(balanceMonth),
          )
        : ACCOUNTS_PAGE_COPY.staleBalanceNote(formatIsoMonthLong(balanceMonth)),
  };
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
    balanceNote: balanceNote(latest.month, currentMonth),
    reserve,
  };
}
