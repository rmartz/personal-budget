import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";

export interface DataCompletenessInputs {
  accountBalances: Record<string, number | undefined>;
  accounts: ReconciliationAccount[];
}

export interface DataCompletenessResult {
  isComplete: boolean;
  missingAccountIds: string[];
}

/**
 * Checks whether every cash account has a balance. A balance is missing when
 * its entry is absent or explicitly `undefined`. Bill payments are
 * never required: each has its amount from its Ledger (`countedBills`).
 */
export function checkDataCompleteness({
  accountBalances,
  accounts,
}: DataCompletenessInputs): DataCompletenessResult {
  const missingAccountIds = accounts
    .filter((a) => accountBalances[a.id] === undefined)
    .map((a) => a.id);

  return {
    isComplete: missingAccountIds.length === 0,
    missingAccountIds,
  };
}
