"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SavingsGoalPurchase } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import type { GoalProgress } from "@/lib/goal-progress";

import { GOAL_PURCHASE_SUMMARY_COPY as COPY } from "./copy";

export interface GoalPurchaseSummaryProps {
  progress: GoalProgress;
  purchases: SavingsGoalPurchase[];
}

const purchaseDayFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** A `YYYY-MM-DD` day for display; it has no timezone, so format it as UTC. */
function formatPurchaseDay(day: string): string {
  return purchaseDayFormatter.format(new Date(`${day}T00:00:00Z`));
}

/** What has been spent on a goal, what is still funded and what is left. */
export function GoalPurchaseSummary({
  progress,
  purchases,
}: GoalPurchaseSummaryProps) {
  const figures = [
    { label: COPY.spentLabel, value: progress.spentAmount },
    { label: COPY.fundedLabel, value: progress.fundedAvailable },
    { label: COPY.leftToFundLabel, value: progress.leftToFund },
  ];

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-3 gap-4">
          {figures.map((figure) => (
            <div key={figure.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{figure.label}</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">
                {currencyFormatter.format(figure.value)}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">
          {COPY.purchasesTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {purchases.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-muted-foreground">
            {COPY.emptyPurchases}
          </p>
        ) : (
          <ul>
            {purchases.map((purchase) => (
              <li
                key={purchase.id}
                className="flex items-center justify-between border-t px-4 py-2 text-sm"
              >
                <span className="text-muted-foreground">
                  {purchase.transactionId === undefined
                    ? COPY.unlinkedPurchase(formatPurchaseDay(purchase.date))
                    : formatPurchaseDay(purchase.date)}
                </span>
                <span className="font-mono tabular-nums">
                  {currencyFormatter.format(purchase.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
