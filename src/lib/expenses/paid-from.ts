import { availableCardId } from "@/lib/credit-cards/available-cards";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * What a Bill is paid from: the Primary account (none chosen), one Everyday
 * account, or a credit card. A Bill stores at most one of
 * `payingAccountId` and `cardId`, so it can't be both.
 */
export type ExpensePaidFrom =
  | { kind: "everyday" }
  | { accountId: string; kind: "account" }
  | { cardId: string; kind: "card" };

export const ANY_EVERYDAY_ACCOUNT: ExpensePaidFrom = { kind: "everyday" };

/** What a Bill is paid from, read from its stored fields. */
export function paidFromOf({
  cardId,
  payingAccountId,
}: {
  cardId?: string;
  payingAccountId?: string;
}): ExpensePaidFrom {
  if (cardId !== undefined) return { cardId, kind: "card" };
  if (payingAccountId !== undefined) {
    return { accountId: payingAccountId, kind: "account" };
  }
  return ANY_EVERYDAY_ACCOUNT;
}

/**
 * The stored fields for what a Bill is paid from. Both are present, so a
 * save that sends them clears the one not chosen.
 */
export function paidFromFields(paidFrom: ExpensePaidFrom): {
  cardId: string | undefined;
  payingAccountId: string | undefined;
} {
  return {
    cardId: paidFrom.kind === "card" ? paidFrom.cardId : undefined,
    payingAccountId:
      paidFrom.kind === "account" ? paidFrom.accountId : undefined,
  };
}

/** The accounts a Bill can be paid from: Everyday accounts. */
export function payingAccounts(
  accounts: ReconciliationAccount[],
): ReconciliationAccount[] {
  return accounts.filter((a) => a.tier === ReconciliationAccountTier.ShortTerm);
}

/** Whether a Bill has anything to be paid from but the Primary account. */
export function hasPaidFromChoice(
  accounts: ReconciliationAccount[],
  cards: CreditCard[],
): boolean {
  return payingAccounts(accounts).length > 0 || cards.length > 0;
}

/**
 * The choice, unless what it names has loaded and is gone: a deleted card, or
 * an account deleted or moved out of Everyday, reads as the Primary account.
 * A list that hasn't loaded (undefined) can't be checked, so the choice stays.
 */
export function availablePaidFrom(
  paidFrom: ExpensePaidFrom,
  accounts: ReconciliationAccount[] | undefined,
  cards: CreditCard[] | undefined,
): ExpensePaidFrom {
  if (paidFrom.kind === "card") {
    return availableCardId(paidFrom.cardId, cards) === undefined
      ? ANY_EVERYDAY_ACCOUNT
      : paidFrom;
  }
  if (
    paidFrom.kind === "account" &&
    accounts !== undefined &&
    !payingAccounts(accounts).some((a) => a.id === paidFrom.accountId)
  ) {
    return ANY_EVERYDAY_ACCOUNT;
  }
  return paidFrom;
}
