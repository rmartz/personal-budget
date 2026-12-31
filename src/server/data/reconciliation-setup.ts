import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { listCreditCards } from "@/server/data/credit-cards";
import { listReconciliationAccounts } from "@/server/data/reconciliation-lists";

/**
 * Server-side read of what a reconciliation is set up with, over the Firebase
 * Admin SDK. Scoped to a `uid` derived from a verified identity.
 */

export interface ReconciliationSetup {
  accounts: ReconciliationAccount[];
  cards: CreditCard[];
}

/** The user's cash accounts and credit cards, as /reconcile uses them. */
export async function getReconciliationSetup(
  uid: string,
): Promise<ReconciliationSetup> {
  const [accounts, cards] = await Promise.all([
    listReconciliationAccounts(uid),
    listCreditCards(uid),
  ]);
  return { accounts, cards };
}
