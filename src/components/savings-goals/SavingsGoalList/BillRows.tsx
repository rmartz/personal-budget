"use client";

import { BillListItem } from "@/components/bills/BillListItem";
import type { ListedBill } from "@/components/savings-goals/SavingsGoalList/listed-bills";
import type { SavingsGoalListBills } from "@/components/savings-goals/SavingsGoalList/savings-goal-list-types";
import type { SwipeOpenRowProps } from "@/components/swipe-reveal/SwipeReveal";

export interface BillRowsProps {
  listed: readonly ListedBill[];
  bills: SavingsGoalListBills;
  swipeRow: (id: string) => SwipeOpenRowProps;
  onDelete: (id: string) => void;
}

/** A Ledger's Bills, in the order given: they can't be dragged (#1446). */
export function BillRows({ listed, bills, swipeRow, onDelete }: BillRowsProps) {
  return (
    <tbody>
      {listed.map(({ bill, facts }) => (
        <BillListItem
          key={bill.id}
          bill={bill}
          facts={facts}
          hintMonth={bills.hintMonth}
          accounts={bills.accounts}
          cards={bills.cards}
          onDelete={onDelete}
          onEdit={bills.onEdit}
          swipe={swipeRow(bill.id)}
        />
      ))}
    </tbody>
  );
}
