import type { LedgerTab } from "@/components/ledger-detail/ledger-tab";
import { type BudgetInput, createBudget } from "@/services/budgets";
import { createNewGoal } from "@/services/savings-goals";

/**
 * How a Ledger's page adds a Budget or a goal. Something added shows at once:
 * `selectTab` opens its tab once it is saved (#1346).
 */
export function useLedgerAdditions(
  uid: string,
  ledgerId: string,
  selectTab: (tab: LedgerTab) => void,
) {
  return {
    addBudget: async (data: BudgetInput): Promise<void> => {
      await createBudget(uid, ledgerId, data);
      selectTab("budgets-goals");
    },
    addGoal: async (
      name: string,
      targetAmount: number,
      openingAmount?: number,
    ): Promise<void> => {
      await createNewGoal(uid, ledgerId, name, targetAmount, openingAmount);
      selectTab("budgets-goals");
    },
  };
}
