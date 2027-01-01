import { get, getDatabase, ref } from "firebase/database";
import { z } from "zod";

import { getClientApp } from "@/lib/firebase/client";
import { storedCollection } from "@/lib/firebase/schema/parse-collection";

interface LinkedPurchase {
  goalId: string;
  purchaseId: string;
}

// All that finding a linked purchase needs, so one in a goal that is unreadable
// for another reason still follows its transaction.
const StoredPurchasesSchema = z.object({
  purchases: z.record(z.string(), z.unknown()),
});
const LinkedPurchaseSchema = z.object({ transactionId: z.string() });

/** The goal purchases, in the ledger's goals, linked to a transaction. */
export async function linkedPurchases(
  uid: string,
  ledgerId: string,
  transactionId: string,
): Promise<LinkedPurchase[]> {
  const snapshot = await get(
    ref(
      getDatabase(getClientApp()),
      `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`,
    ),
  );
  if (!snapshot.exists()) return [];
  const goals = storedCollection(
    `budgetLedgerSavingsGoals/${ledgerId}`,
    snapshot.val(),
  );
  return Object.entries(goals).flatMap(([goalId, goal]) =>
    Object.entries(StoredPurchasesSchema.safeParse(goal).data?.purchases ?? {})
      .filter(
        ([, purchase]) =>
          LinkedPurchaseSchema.safeParse(purchase).data?.transactionId ===
          transactionId,
      )
      .map(([purchaseId]) => ({ goalId, purchaseId })),
  );
}
