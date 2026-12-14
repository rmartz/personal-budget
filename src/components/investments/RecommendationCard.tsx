"use client";

import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { currencyFormatter } from "@/lib/formatters";

import { RECOMMENDATION_CARD_COPY } from "./copy";

export interface RecommendationCardProps {
  buysTotal: number;
  /** Today's setup would give a different recommendation from the saved one. */
  changedSinceSave?: boolean;
  /**
   * The saved month's buy (positive) or sell (negative); undefined until the
   * month is saved with a complete result.
   */
  recommendedAmount: number | undefined;
  sellsTotal: number;
}

export function RecommendationCard({
  buysTotal,
  changedSinceSave = false,
  recommendedAmount,
  sellsTotal,
}: RecommendationCardProps) {
  const isUnknown = recommendedAmount === undefined;
  const amount = recommendedAmount ?? 0;
  const magnitude = currencyFormatter.format(Math.abs(amount));
  const headline = isUnknown
    ? RECOMMENDATION_CARD_COPY.unknown
    : amount > 0
      ? RECOMMENDATION_CARD_COPY.buy(magnitude)
      : amount < 0
        ? RECOMMENDATION_CARD_COPY.sell(magnitude)
        : RECOMMENDATION_CARD_COPY.hold;

  return (
    <Card className="flex flex-col gap-2 p-4">
      <CardHeader className="p-0">
        <CardTitle className="text-sm font-semibold">
          {RECOMMENDATION_CARD_COPY.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 p-0">
        <p className="text-2xl font-bold tabular-nums">{headline}</p>
        <p className="text-sm text-muted-foreground">
          {RECOMMENDATION_CARD_COPY.buysAndSells(
            currencyFormatter.format(buysTotal),
            currencyFormatter.format(sellsTotal),
          )}
        </p>
        {(isUnknown || changedSinceSave) && (
          <p className="text-sm">
            <Link href="/reconcile" className="text-primary hover:underline">
              {isUnknown
                ? RECOMMENDATION_CARD_COPY.notSaved
                : RECOMMENDATION_CARD_COPY.changedSinceSave}
            </Link>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
