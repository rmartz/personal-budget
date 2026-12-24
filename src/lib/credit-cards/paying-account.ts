import { payingAccounts } from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * Who pays a card's statement, as far as it is settled: the Everyday account
 * chosen for it, or the only Everyday account there is (`account`); any of
 * several Everyday accounts when none is chosen (`any`); or none, with no
 * Everyday account, when a tier above keeps the statement (`none`). A choice
 * that is gone or no longer in Everyday counts as none chosen.
 */
export type CardPayer =
  | { account: ReconciliationAccount; kind: "account" }
  | { kind: "any" }
  | { kind: "none" };

export function cardPayer(
  card: Pick<CreditCard, "payingAccountId">,
  accounts: ReconciliationAccount[],
): CardPayer {
  const everyday = payingAccounts(accounts);
  const account =
    everyday.find((a) => a.id === card.payingAccountId) ??
    (everyday.length === 1 ? everyday[0] : undefined);
  if (account !== undefined) return { account, kind: "account" };
  return everyday.length === 0 ? { kind: "none" } : { kind: "any" };
}
