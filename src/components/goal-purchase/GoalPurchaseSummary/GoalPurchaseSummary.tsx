"use client";

import { GOAL_PURCHASE_SUMMARY_COPY as COPY } from "@/components/goal-purchase/copy";
import {
  GoalPurchaseRow,
  type PurchaseEntry,
} from "@/components/goal-purchase/GoalPurchaseRow";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SavingsGoalPurchase } from "@/lib/firebase/schema/savings-goals";

export interface GoalPurchaseSummaryProps {
  /** Each linked expense's summary and notes, keyed by transaction id. */
  purchaseEntries: Partial<Record<string, PurchaseEntry>>;
  purchases: SavingsGoalPurchase[];
  onDeletePurchase?: (
    purchase: SavingsGoalPurchase,
    entry: PurchaseEntry,
  ) => void;
  onEditPurchase?: (
    purchase: SavingsGoalPurchase,
    entry: PurchaseEntry,
  ) => void;
}

/**
 * What has been spent on a goal, a purchase at a time. Its funded and
 * remaining figures are in `GoalOverview`, as the Goals list shows them.
 */
export function GoalPurchaseSummary({
  purchaseEntries,
  purchases,
  onDeletePurchase,
  onEditPurchase,
}: GoalPurchaseSummaryProps) {
  const swipeRow = useSwipeOpenRow();
  const rows = purchases.map((purchase) => ({
    ...purchase,
    entry:
      purchase.transactionId === undefined
        ? undefined
        : purchaseEntries[purchase.transactionId],
  }));

  return (
    <Card className="overflow-hidden">
      <CardHeader className="px-4 pb-2">
        <CardTitle className="text-sm font-semibold">
          {rows.length === 1 ? COPY.purchaseTitle : COPY.purchasesTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {rows.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-muted-foreground">
            {COPY.emptyPurchases}
          </p>
        ) : rows.length === 1 && rows[0] !== undefined ? (
          // One purchase reads better on its own than as a one-row list.
          <GoalPurchaseRow
            entry={rows[0].entry}
            purchase={rows[0]}
            onDelete={onDeletePurchase}
            onEdit={onEditPurchase}
            standalone
            swipe={swipeRow(rows[0].id)}
          />
        ) : (
          <ul>
            {rows.map((purchase) => (
              <GoalPurchaseRow
                key={purchase.id}
                entry={purchase.entry}
                purchase={purchase}
                onDelete={onDeletePurchase}
                onEdit={onEditPurchase}
                swipe={swipeRow(purchase.id)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
