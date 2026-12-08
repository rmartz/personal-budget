"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { currencyFormatter } from "@/lib/formatters";

import { RECOMMENDATION_CARD_COPY } from "./copy";

export interface RecommendationCardProps {
  buysTotal: number;
  /** The posture never applies margin, so a missing margin changes nothing. */
  ignoresMargin?: boolean;
  /** Omitted when margin is unknown, so the recommendation is unadjusted. */
  margin?: number;
  /** Net buy (positive) or sell (negative). */
  recommendedAmount: number;
  sellsTotal: number;
}

export function RecommendationCard({
  buysTotal,
  ignoresMargin = false,
  margin,
  recommendedAmount,
  sellsTotal,
}: RecommendationCardProps) {
  const magnitude = currencyFormatter.format(Math.abs(recommendedAmount));
  const headline =
    recommendedAmount > 0
      ? RECOMMENDATION_CARD_COPY.buy(magnitude)
      : recommendedAmount < 0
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
        {margin === undefined && !ignoresMargin && (
          <p className="text-xs text-muted-foreground">
            {RECOMMENDATION_CARD_COPY.notMarginAdjusted}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
