import type { SavingsGoalListBudgets } from "@/components/savings-goals/SavingsGoalList/savings-goal-list-types";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { compareMonthlyCost } from "@/lib/budgets/monthly-cost-order";
import { type FundedBudget, isBill } from "@/lib/firebase/schema/savings-goals";

/** A Bill with what its row shows. */
export interface ListedBill {
  bill: FundedBudget;
  facts: BillRowFacts;
}

/**
 * The Bills among a ledger's budgets, the highest average monthly cost first
 * (#1446). Every Bill has facts, which are worked out from the same budgets
 * (`ledgerBudgetsList`).
 */
export function listedBills({
  bills,
  items,
}: SavingsGoalListBudgets): ListedBill[] {
  return items
    .filter(isBill)
    .toSorted(compareMonthlyCost)
    .flatMap((bill) => {
      const facts = bills?.facts.get(bill.id);
      return facts === undefined ? [] : [{ bill, facts }];
    });
}
