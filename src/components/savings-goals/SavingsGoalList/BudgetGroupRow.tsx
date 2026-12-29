"use client";

import { BillListItem } from "@/components/bills/BillListItem";
import { BudgetListItem } from "@/components/budgets/BudgetListItem";
import type { RowDrag } from "@/components/savings-goals/row-drag";
import type { SavingsGoalListBudgets } from "@/components/savings-goals/SavingsGoalList/savings-goal-list-types";
import type { CashCapLedger } from "@/components/savings-goals/TargetCashCapWarning";
import type { SwipeOpenRowProps } from "@/components/swipe-reveal/SwipeReveal";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

export interface BudgetGroupRowProps {
  budget: FundedBudget;
  budgets: SavingsGoalListBudgets;
  ledger?: CashCapLedger;
  rank: number;
  drag?: RowDrag;
  swipe: SwipeOpenRowProps;
  onDelete: (id: string) => void;
}

/** A row of the budgets group: a Bill's row (#1291), or a budget's. */
export function BudgetGroupRow({
  budget,
  budgets,
  ledger,
  rank,
  drag,
  swipe,
  onDelete,
}: BudgetGroupRowProps) {
  const { bills } = budgets;
  const billFacts = bills?.facts.get(budget.id);
  return bills !== undefined && billFacts !== undefined ? (
    <BillListItem
      bill={budget}
      facts={billFacts}
      hintMonth={bills.hintMonth}
      rank={rank}
      accounts={bills.accounts}
      cards={bills.cards}
      onDelete={onDelete}
      onEdit={bills.onEdit}
      drag={drag}
      swipe={swipe}
    />
  ) : (
    <BudgetListItem
      budget={budget}
      ledger={ledger}
      rank={rank}
      spentAmount={budgets.spent[budget.id] ?? 0}
      spentThisMonthAmount={budgets.spentThisMonth[budget.id] ?? 0}
      removedOutright={budgets.unused?.has(budget.id) ?? false}
      onDelete={onDelete}
      onEdit={budgets.onEdit}
      drag={drag}
      swipe={swipe}
    />
  );
}
