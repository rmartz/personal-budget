"use client";

import Link from "next/link";

import {
  MISSING_BALANCES_CARD_COPY,
  RECOMMENDATION_CARD_COPY,
} from "@/components/investments/copy";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { currencyFormatter } from "@/lib/formatters";

export interface MissingBalancesCardProps {
  buysTotal: number;
  sellsTotal: number;
}

/**
 * Stands in for the recommendation while a balance it needs for the month is
 * missing, and links to Reconcile, where it is entered. The ledgers' buys and
 * sells don't depend on balances, so they still show.
 */
export function MissingBalancesCard({
  buysTotal,
  sellsTotal,
}: MissingBalancesCardProps) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <CardHeader className="p-0">
        <CardTitle className="text-sm font-semibold">
          <Link href="/reconcile" className="text-primary hover:underline">
            {MISSING_BALANCES_CARD_COPY.title}
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 p-0">
        <p className="text-sm">{MISSING_BALANCES_CARD_COPY.description}</p>
        <p className="text-sm text-muted-foreground">
          {RECOMMENDATION_CARD_COPY.buysAndSells(
            currencyFormatter.format(buysTotal),
            currencyFormatter.format(sellsTotal),
          )}
        </p>
      </CardContent>
    </Card>
  );
}
