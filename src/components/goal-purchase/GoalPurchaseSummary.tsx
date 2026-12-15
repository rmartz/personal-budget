"use client";

import { InfoTooltip } from "@/components/info-tooltip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SavingsGoalPurchase } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import type { GoalProgress } from "@/lib/goal-progress";

import { GOAL_PURCHASE_SUMMARY_COPY as COPY } from "./copy";

export interface GoalPurchaseSummaryProps {
  /** The ledger's cash, to flag a still-funded amount that exceeds it. */
  ledgerCashBalance: number;
  progress: GoalProgress;
  /** Each linked expense's description, keyed by transaction id. */
  purchaseNotes: Partial<Record<string, string>>;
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
  ledgerCashBalance,
  progress,
  purchaseNotes,
  purchases,
}: GoalPurchaseSummaryProps) {
  // An overspent ledger has no cash to spend, not a negative amount of it.
  const availableCash = Math.max(0, ledgerCashBalance);
  const figures = [
    { label: COPY.spentLabel, value: progress.spentAmount },
    {
      label: COPY.fundedLabel,
      value: progress.fundedAvailable,
      // Spending all of it now would draw on investments or overspend.
      warning:
        progress.fundedAvailable > availableCash
          ? COPY.fundedBeyondCash(currencyFormatter.format(availableCash))
          : undefined,
    },
    { label: COPY.leftToFundLabel, value: progress.leftToFund },
  ];
  const rows = purchases.map((purchase) => ({
    ...purchase,
    note:
      purchase.transactionId === undefined
        ? undefined
        : purchaseNotes[purchase.transactionId],
  }));

  return (
    <Card>
      <CardContent className="pt-6">
        <dl className="grid grid-cols-3 gap-4">
          {figures.map((figure) => (
            <div key={figure.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{figure.label}</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">
                {figure.warning === undefined ? (
                  currencyFormatter.format(figure.value)
                ) : (
                  <InfoTooltip
                    className="text-amber-700 dark:text-amber-400"
                    label={figure.warning}
                  >
                    {currencyFormatter.format(figure.value)}
                  </InfoTooltip>
                )}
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
        {rows.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-muted-foreground">
            {COPY.emptyPurchases}
          </p>
        ) : (
          <ul>
            {rows.map((purchase) => (
              <li
                key={purchase.id}
                className="flex items-center justify-between gap-4 border-t px-4 py-2 text-sm"
              >
                <span className="flex min-w-0 items-baseline gap-3">
                  <span className="shrink-0 text-muted-foreground">
                    {purchase.transactionId === undefined
                      ? COPY.unlinkedPurchase(formatPurchaseDay(purchase.date))
                      : formatPurchaseDay(purchase.date)}
                  </span>
                  {purchase.note !== undefined && (
                    <span className="truncate">{purchase.note}</span>
                  )}
                </span>
                <span className="shrink-0 font-mono tabular-nums">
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
