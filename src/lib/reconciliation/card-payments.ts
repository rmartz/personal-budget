import { cardPayer } from "@/lib/credit-cards/paying-account";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import type { CardBalances } from "@/lib/firebase/schema/reconciliations";
import { tierBillAccountId } from "@/lib/reconciliation/account-slots";
import {
  cardTotalBalance,
  splitCardBalances,
} from "@/lib/reconciliation/card-expenses";

/** A card's statement, as part of what the Everyday account paying it needs. */
export interface CardPayment {
  accountId: string;
  accountName: string;
  /** What is still owed on the statement, as it counts toward the target. */
  amount: number;
  cardId: string;
  /**
   * The card names this account. False when it names none, so the Primary
   * account pays it (#1212).
   */
  chosen: boolean;
  dueDay?: number;
  name: string;
  /**
   * For a card that names no account: the Primary account is known (chosen,
   * inferred or the only Everyday account), so the line can name it. False
   * while Reconcile can't infer it yet, when the account is only a stand-in.
   */
  primaryKnown: boolean;
}

/**
 * Each card's statement still owed, on the Everyday account that pays it
 * (#1211): the one the card names, or else the Primary account (#1212), as
 * the targets put it (`tierBillAccountId`). A card owing nothing is listed with an
 * amount of 0; one with no Everyday account to pay it is left out.
 */
export function cardPayments({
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
  /**
   * This month's Primary account (#1212), chosen or inferred: the result's
   * `primaryAccountId`, else the chosen one while Reconcile can't infer yet.
   */
  primaryAccountId?: string;
}): CardPayment[] {
  return cards.flatMap((card) => {
    const { dueDay, id, name, payingAccountId } = card;
    const { statement } = splitCardBalances({
      statementBalance: cardBalances[id]?.statementBalance ?? 0,
      totalBalance: cardTotalBalance(cardBalances[id]) ?? 0,
    });
    const accountId = tierBillAccountId(
      { payingAccountId },
      ReconciliationAccountTier.ShortTerm,
      accounts,
      accountBalances,
      primaryAccountId,
    );
    const account = accounts.find((a) => a.id === accountId);
    if (account === undefined) return [];
    const payer = cardPayer(card, accounts, primaryAccountId);
    return [
      {
        accountId: account.id,
        accountName: account.name,
        amount: Math.max(statement, 0),
        cardId: id,
        chosen: payer.kind === "account",
        primaryKnown: payer.kind === "primary" && payer.account !== undefined,
        ...(dueDay !== undefined ? { dueDay } : {}),
        name,
      },
    ];
  });
}
