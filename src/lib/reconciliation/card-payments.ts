import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import { everydayBillAccountId } from "@/lib/reconciliation/account-slots";
import {
  cardTotalBalance,
  splitCardBalances,
} from "@/lib/reconciliation/card-expenses";

/** A card's statement, as part of what the Everyday account paying it needs. */
export interface CardPayment {
  accountId: string;
  /** What is still owed on the statement, as it counts toward the target. */
  amount: number;
  cardId: string;
  dueDay?: number;
  name: string;
}

/**
 * Each card's statement still owed, on the Everyday account that pays it
 * (#1211): the one the card names, or else Everyday's anchor, as the targets
 * put it (`everydayBillAccountId`). A card owing nothing on its statement, or
 * with no Everyday account to pay it, is left out.
 */
export function cardPayments({
  accountBalances,
  accounts,
  cardBalances,
  cards,
}: {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
  cardBalances: Record<string, CardBalances | undefined>;
  cards: CreditCard[];
}): CardPayment[] {
  return cards.flatMap(({ dueDay, id, name, payingAccountId }) => {
    const { statement } = splitCardBalances({
      statementBalance: cardBalances[id]?.statementBalance ?? 0,
      totalBalance: cardTotalBalance(cardBalances[id]) ?? 0,
    });
    const accountId = everydayBillAccountId(
      { payingAccountId },
      accounts,
      accountBalances,
    );
    if (statement <= 0 || accountId === undefined) return [];
    return [
      {
        accountId,
        amount: statement,
        cardId: id,
        ...(dueDay !== undefined ? { dueDay } : {}),
        name,
      },
    ];
  });
}
