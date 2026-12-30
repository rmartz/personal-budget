import { z } from "zod";

import { getAdminDatabase } from "@/lib/firebase/admin";
import { storedCollection } from "@/lib/firebase/schema/parse-collection";

// All that clearing needs of a Bill, so one that is unreadable for another
// reason is still cleared.
const BillReferencesSchema = z.object({
  bill: z.object({
    cardId: z.string().optional().catch(undefined),
    payingAccountId: z.string().optional().catch(undefined),
  }),
});

/**
 * The writes that take `id`, a card or an account, off every Bill of every
 * Ledger paid from it (#1291), deleted Bills included, as paths under the
 * user. Such a Bill is then paid from the Primary account.
 */
export async function billReferenceClears(
  uid: string,
  field: "cardId" | "payingAccountId",
  id: string,
): Promise<Record<string, null>> {
  const root = "budgetLedgerSavingsGoals";
  const stored = await getAdminDatabase().ref(`users/${uid}/${root}`).get();
  const clears: Record<string, null> = {};
  for (const [ledgerId, records] of Object.entries(
    storedCollection(root, stored.val()),
  )) {
    const path = `${root}/${ledgerId}`;
    for (const [goalId, record] of Object.entries(
      storedCollection(path, records),
    )) {
      if (BillReferencesSchema.safeParse(record).data?.bill[field] === id) {
        clears[`${path}/${goalId}/bill/${field}`] = null;
      }
    }
  }
  return clears;
}
