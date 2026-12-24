import { useMemo } from "react";

import { budgetOpeningFreeMoney } from "@/lib/budgets/budget-opening";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";

export interface OpeningFreeMoneyInput {
  /** The ledger's free money, or undefined while it isn't read whole. */
  available: number | undefined;
  /** Its posted transactions, as the replay that funds a new record counts them. */
  posted: BudgetLedgerTransaction[];
  /** Its goals and budgets as stored. */
  records: readonly BudgetLedgerSavingsGoal[];
}

/**
 * What a budget or goal created at `openedAt` would start from (#849): the
 * ledger's free money then, by the same replay that funds it once saved.
 * Undefined while its dialog is closed (`openedAt` undefined) or the ledger
 * wasn't read whole.
 */
export function useOpeningFreeMoney(
  openedAt: Date | undefined,
  { available, posted, records }: OpeningFreeMoneyInput,
): number | undefined {
  return useMemo(
    () =>
      openedAt === undefined || available === undefined
        ? undefined
        : budgetOpeningFreeMoney(records, posted, openedAt),
    [openedAt, available, records, posted],
  );
}
