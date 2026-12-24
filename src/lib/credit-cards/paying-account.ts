import { payingAccounts } from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

/**
 * Who pays a card's statement: the Everyday account the card names
 * (`account`); the Primary account when it names none (`primary`, #1212),
 * with that account when it is known (the only Everyday account, or the one
 * `primaryAccountId` gives); or none, with no Everyday account, when a tier
 * above keeps the statement (`none`). A choice that is gone or no longer in
 * Everyday counts as none named.
 */
export type CardPayer =
  | { account: ReconciliationAccount; kind: "account" }
  | { account?: ReconciliationAccount; kind: "primary" }
  | { kind: "none" };

export function cardPayer(
  card: Pick<CreditCard, "payingAccountId">,
  accounts: ReconciliationAccount[],
  primaryAccountId?: string,
): CardPayer {
  const everyday = payingAccounts(accounts);
  if (everyday.length === 0) return { kind: "none" };
  const named = everyday.find((a) => a.id === card.payingAccountId);
  if (named !== undefined) return { account: named, kind: "account" };
  const primary =
    everyday.length === 1
      ? everyday[0]
      : everyday.find((a) => a.id === primaryAccountId);
  return primary === undefined
    ? { kind: "primary" }
    : { account: primary, kind: "primary" };
}
