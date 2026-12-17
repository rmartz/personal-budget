"use client";

import { SAVINGS_GOAL_LIST_COPY } from "@/components/savings-goals/copy";
import { SavingsGoalListItem } from "@/components/savings-goals/SavingsGoalListItem";
import { Card } from "@/components/ui/card";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";

export interface SavingsGoalListViewProps {
  /** The ledger's cash cap: targets above it show a warning. */
  cashCap?: number;
  goals: FundedSavingsGoal[];
  /**
   * Show only the first this many goals in priority order. The last one shown
   * can still move down, swapping with the first hidden goal.
   */
  limit?: number;
  onDelete: (id: string) => void;
  onEdit: (
    id: string,
    data: { name: string; targetAmount: number },
  ) => Promise<void>;
  onReorder: (goalId: string, swapWithId: string) => Promise<void>;
}

export function SavingsGoalListView({
  cashCap,
  goals,
  limit,
  onDelete,
  onEdit,
  onReorder,
}: SavingsGoalListViewProps) {
  const sorted = [...goals].sort((a, b) => a.priority - b.priority);
  const shown = limit === undefined ? sorted : sorted.slice(0, limit);

  return (
    <div className="flex flex-col gap-4">
      {/* The ledger page heads this list with its own "Goals in this
          ledger" title (#869). */}
      {sorted.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {SAVINGS_GOAL_LIST_COPY.emptyStateMessage}
        </p>
      ) : (
        // On a phone the card is narrower than the table, so it scrolls
        // inside its card like the transactions do. The actions column stays
        // pinned to the card's right edge, so edit and the menu show without
        // scrolling (#826). The card is a size container, so the # column
        // follows the card's width, not the viewport's.
        <Card className="@container overflow-hidden">
          <div className="relative overflow-x-auto" data-goals-scroller>
            <table className="w-full">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="hidden px-3 py-3 @xl:px-4 text-center @xl:table-cell">
                    {SAVINGS_GOAL_LIST_COPY.columnPriority}
                  </th>
                  <th className="px-3 py-3 @xl:px-4">
                    {SAVINGS_GOAL_LIST_COPY.columnName}
                  </th>
                  <th className="px-3 py-3 @xl:px-4 text-right">
                    {SAVINGS_GOAL_LIST_COPY.columnTarget}
                  </th>
                  <th className="px-3 py-3 @xl:px-4 text-right">
                    {SAVINGS_GOAL_LIST_COPY.columnFunded}
                  </th>
                  <th className="px-3 py-3 @xl:px-4">
                    {SAVINGS_GOAL_LIST_COPY.columnProgress}
                  </th>
                  {/* Opaque, so scrolled cells don't show through: the card
                      colour with the header row's tint laid over it. */}
                  <th className="sticky right-0 bg-card shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.2)] bg-linear-to-r from-muted/50 to-muted/50 px-3 py-3 @xl:px-4">
                    {SAVINGS_GOAL_LIST_COPY.columnActions}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((goal, index) => {
                  const isFirst = index === 0;
                  const isLast = index === sorted.length - 1;
                  const prevGoal = isFirst ? undefined : sorted[index - 1];
                  const nextGoal = isLast ? undefined : sorted[index + 1];

                  return (
                    <SavingsGoalListItem
                      key={goal.id}
                      cashCap={cashCap}
                      goal={goal}
                      onDelete={onDelete}
                      onEdit={onEdit}
                      onReorder={onReorder}
                      isFirst={isFirst}
                      isLast={isLast}
                      prevGoalId={prevGoal?.id}
                      nextGoalId={nextGoal?.id}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
