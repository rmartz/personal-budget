import {
  type BalanceNote,
  balanceNote,
} from "@/components/accounts/AccountsView";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { CREDIT_CARD_LIST_COPY as COPY } from "@/components/credit-cards/CreditCardList/CreditCardList.copy";
import type { LatestCardBalances } from "@/lib/accounts/latest-balances";
import { formatCurrency } from "@/lib/formatters";

/** Each card's latest balances; undefined while loading, "unavailable" on failure. */
export type CardBalancesState =
  Record<string, LatestCardBalances> | "unavailable" | undefined;

export interface CardRowFigure {
  /** Set when the figure is from an earlier month than the current one. */
  note?: BalanceNote;
  text: string;
}

/**
 * A card row's figures (#1146): its latest statement balance, then its total
 * unless it is the same amount from the same month, each with a note when it
 * is from an earlier month. None while the balances load.
 */
export function cardRowFigures(
  cardId: string,
  balances: CardBalancesState,
  currentMonth: string,
): CardRowFigure[] {
  if (balances === undefined) return [];
  if (balances === "unavailable") {
    return [{ text: ACCOUNTS_PAGE_COPY.balanceUnavailable }];
  }
  const { statementBalance, totalBalance } = balances[cardId] ?? {};
  const figures: CardRowFigure[] = [];
  if (statementBalance !== undefined) {
    figures.push({
      note: balanceNote(statementBalance.month, currentMonth),
      text: COPY.statementFigure({
        amount: formatCurrency(statementBalance.amount),
      }),
    });
  }
  // A total the same as the statement, entered for the same month, says
  // nothing more.
  if (
    totalBalance !== undefined &&
    (totalBalance.amount !== statementBalance?.amount ||
      totalBalance.month !== statementBalance.month)
  ) {
    figures.push({
      note: balanceNote(totalBalance.month, currentMonth),
      text: COPY.totalFigure({ amount: formatCurrency(totalBalance.amount) }),
    });
  }
  return figures.length > 0
    ? figures
    : [{ text: ACCOUNTS_PAGE_COPY.noBalance }];
}
