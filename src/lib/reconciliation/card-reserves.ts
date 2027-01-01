import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import { tierBillAccountId } from "@/lib/reconciliation/account-slots";
import { cardExpenses } from "@/lib/reconciliation/card-expenses";

/** A card's pending charges, as part of what the account holding them needs. */
export interface CardReserve {
  accountId: string;
  amount: number;
}

/**
 * Each card's pending charges on the account whose target holds them (#1422),
 * as `calculateAccountTargets` places them: the Savings account the card names,
 * or else Savings' anchor (`tierBillAccountId`). With no Savings account the
 * Primary account keeps them. A card with nothing pending is left out.
 */
export function cardReserves({
  accountBalances,
  accounts,
  cardBalances,
  cards,
  primaryAccountId,
}: {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  cardBalances: Record<string, CardBalances | undefined>;
  cards: CreditCard[];
  /** The result's `primaryAccountId`, chosen or inferred. */
  primaryAccountId?: string;
}): CardReserve[] {
  return cardExpenses(cards, cardBalances)
    .filter(({ amount, inReserve }) => inReserve === true && amount > 0)
    .flatMap((expense) => {
      const accountId =
        tierBillAccountId(
          expense,
          ReconciliationAccountTier.Reserve,
          accounts,
          accountBalances,
        ) ?? primaryAccountId;
      return accountId === undefined
        ? []
        : [{ accountId, amount: expense.amount }];
    });
}
