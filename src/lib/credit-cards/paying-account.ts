import { payingAccounts } from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * The Everyday account chosen to pay the card's statement. Undefined when none
 * is chosen, or the one chosen is gone or no longer in Everyday: the statement
 * is then paid from any Everyday account.
 */
export function chosenPayingAccount(
  card: Pick<CreditCard, "payingAccountId">,
  accounts: ReconciliationAccount[],
): ReconciliationAccount | undefined {
  return payingAccounts(accounts).find((a) => a.id === card.payingAccountId);
}
