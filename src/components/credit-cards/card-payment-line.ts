import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { cardPayer } from "@/lib/credit-cards/paying-account";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * The line saying which account pays a card's statement, and by when: the one
 * it names, else the Primary account (`primaryAccountId`, #1212). With no
 * Everyday account a tier above keeps the statement, so it gives only the due
 * day, and nothing without one.
 */
export function cardPaymentLine(
  card: Pick<CreditCard, "dueDay" | "payingAccountId">,
  accounts: ReconciliationAccount[],
  primaryAccountId?: string,
): string | undefined {
  const payer = cardPayer(card, accounts, primaryAccountId);
  if (payer.kind === "none") {
    return card.dueDay === undefined
      ? undefined
      : CARD_PAYMENT_COPY.dueOnly({ dueDay: card.dueDay });
  }
  return payer.kind === "account"
    ? CARD_PAYMENT_COPY.payment({
        account: payer.account.name,
        dueDay: card.dueDay,
      })
    : CARD_PAYMENT_COPY.primaryPayment({
        account: payer.account?.name,
        dueDay: card.dueDay,
      });
}
