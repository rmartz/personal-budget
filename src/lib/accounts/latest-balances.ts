import type { Reconciliation } from "@/lib/firebase/schema/reconciliations";
import { cardTotalBalance } from "@/lib/reconciliation/card-expenses";

/** An account's most recent stored balance and the month it was entered for. */
export interface LatestBalance {
  amount: number;
  /** `YYYY-MM`. */
  month: string;
}

/**
 * Each account's balance from the latest month that has one. A month without
 * a balance for an account (left blank, or entered before the account
 * existed) doesn't hide an earlier one.
 */
export function latestAccountBalances(
  months: Pick<Reconciliation, "accountBalances" | "month">[],
): Record<string, LatestBalance> {
  const latest: Record<string, LatestBalance> = {};
  for (const { accountBalances, month } of months) {
    for (const [id, amount] of Object.entries(accountBalances)) {
      const held = latest[id];
      if (held === undefined || month > held.month) {
        latest[id] = { amount, month };
      }
    }
  }
  return latest;
}

/**
 * A card's most recent stored balances. The statement and total are tracked
 * apart, since a month may have one without the other; either is absent
 * until one is entered. A month's total is its entered total, or its
 * statement balance when the total is blank, as Reconcile counts it
 * (`cardTotalBalance`).
 */
export interface LatestCardBalances {
  statementBalance?: LatestBalance;
  totalBalance?: LatestBalance;
}

/** Each account's and each card's latest stored balances. */
export interface LatestBalances {
  /** By account id. */
  balances: Record<string, LatestBalance>;
  /** By card id. */
  cardBalances: Record<string, LatestCardBalances>;
}

/**
 * Each card's statement and total balance, each from the latest month that
 * has it. A month with only a total doesn't hide an earlier statement.
 */
export function latestCardBalances(
  months: Pick<Reconciliation, "cardBalances" | "month">[],
): Record<string, LatestCardBalances> {
  const latest: Record<string, LatestCardBalances> = {};
  for (const { cardBalances, month } of months) {
    for (const [id, entered] of Object.entries(cardBalances)) {
      const held = latest[id] ?? {};
      const figures = {
        statementBalance: entered.statementBalance,
        totalBalance: cardTotalBalance(entered),
      };
      for (const key of ["statementBalance", "totalBalance"] as const) {
        const amount = figures[key];
        const heldFigure = held[key];
        if (
          amount !== undefined &&
          (heldFigure === undefined || month > heldFigure.month)
        ) {
          held[key] = { amount, month };
        }
      }
      if (Object.keys(held).length > 0) latest[id] = held;
    }
  }
  return latest;
}
