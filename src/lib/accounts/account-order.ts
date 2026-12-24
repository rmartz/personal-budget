import { recordKeySchema } from "@/lib/firebase/record-key";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  firebaseToReconciliationAccount,
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";

/** Most to least liquid: the order the account types are listed in. */
export const ACCOUNT_TIER_ORDER = [
  ReconciliationAccountTier.ShortTerm,
  ReconciliationAccountTier.Reserve,
  ReconciliationAccountTier.LongTerm,
] as const;

/**
 * Oldest first. An account's id is a push key (`newRecordKey`, or the
 * database's own), whose first characters are its creation time in an
 * alphabet that sorts in ASCII order, so comparing ids by code unit, not by
 * locale, compares when the accounts were added. Accounts carry no other
 * creation time: `createdMonth` is only a month, and absent on older ones.
 * An id that isn't a push key (seeded sample data) counts as older than any
 * push key, so an account added later still lists after it.
 */
export function compareAccountsCreated(aId: string, bId: string): number {
  const aPushKey = recordKeySchema.safeParse(aId).success;
  const bPushKey = recordKeySchema.safeParse(bId).success;
  if (aPushKey !== bPushKey) return aPushKey ? 1 : -1;
  if (aId === bId) return 0;
  return aId < bId ? -1 : 1;
}

/**
 * The order accounts are listed in everywhere: by type, Everyday, then
 * Savings, then Long-term, and oldest first within a type.
 */
export function compareAccounts(
  a: Pick<ReconciliationAccount, "id" | "tier">,
  b: Pick<ReconciliationAccount, "id" | "tier">,
): number {
  return (
    ACCOUNT_TIER_ORDER.indexOf(a.tier) - ACCOUNT_TIER_ORDER.indexOf(b.tier) ||
    compareAccountsCreated(a.id, b.id)
  );
}

/**
 * The stored accounts, read through `parseCollection` so a bad one is
 * reported, in the order they are listed in (`compareAccounts`). The one way
 * the app and the server read the account list, so every list agrees; the
 * converter is import-restricted elsewhere (`no-restricted-imports`,
 * eslint-rules/restrictions.ts).
 */
export function parseAccounts(stored: unknown): ReconciliationAccount[] {
  return parseCollection(
    "reconciliationAccounts",
    stored,
    firebaseToReconciliationAccount,
  ).toSorted(compareAccounts);
}
