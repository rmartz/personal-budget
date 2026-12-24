import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { cardPayer } from "@/lib/credit-cards/paying-account";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * The line saying which account pays a card's statement, and by when. With
 * no Everyday account a tier above keeps the statement, so it gives only the
 * due day, and nothing without one.
 */
export function cardPaymentLine(
  card: Pick<CreditCard, "dueDay" | "payingAccountId">,
  accounts: ReconciliationAccount[],
): string | undefined {
  const payer = cardPayer(card, accounts);
  if (payer.kind === "none") {
    return card.dueDay === undefined
      ? undefined
      : CARD_PAYMENT_COPY.dueOnly({ dueDay: card.dueDay });
  }
  return CARD_PAYMENT_COPY.payment({
    account: payer.kind === "account" ? payer.account.name : undefined,
    dueDay: card.dueDay,
  });
}
