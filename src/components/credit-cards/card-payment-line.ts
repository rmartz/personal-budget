import { CARD_PAYMENT_COPY } from "@/components/credit-cards/copy";
import { cardPayer } from "@/lib/credit-cards/paying-account";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * The line saying which account pays a card's statement, and by when. None
 * with no Everyday account, since a tier above keeps the statement then.
 */
export function cardPaymentLine(
  card: Pick<CreditCard, "dueDay" | "payingAccountId">,
  accounts: ReconciliationAccount[],
): string | undefined {
  const payer = cardPayer(card, accounts);
  return payer.kind === "none"
    ? undefined
    : CARD_PAYMENT_COPY.payment({
        account: payer.kind === "account" ? payer.account.name : undefined,
        dueDay: card.dueDay,
      });
}
