"use client";

import { Trash2 } from "lucide-react";

import { TRADES_THIS_MONTH_CARD_COPY as COPY } from "@/components/investments/TradesThisMonthCard/TradesThisMonthCard.copy";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  SwipeReveal,
  useSwipeOpenRow,
} from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCalendarDay } from "@/lib/calendar-day";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { formatCurrency } from "@/lib/formatters";

export interface TradesThisMonthCardProps {
  /** A trade couldn't be deleted. */
  deleteError?: string;
  /** Each holding's name by id; a trade of a deleted holding has none. */
  holdingNames: ReadonlyMap<string, string>;
  onDelete: (trade: InvestmentTrade) => void;
  /** The month's trades, in the order to list them. */
  trades: InvestmentTrade[];
}

/** The trades recorded this month (#1080), each with a way to delete it. */
export function TradesThisMonthCard({
  deleteError,
  holdingNames,
  onDelete,
  trades,
}: TradesThisMonthCardProps) {
  const swipeRow = useSwipeOpenRow();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{COPY.heading}</CardTitle>
      </CardHeader>
      {/* No side padding: each row's swipe runs to the card's edges, and
          the rows and notes pad themselves. */}
      <CardContent className="flex flex-col gap-2 px-0 text-sm">
        {trades.length === 0 ? (
          <p className="px-6 text-muted-foreground">{COPY.empty}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {trades.map((trade) => {
              const holding =
                holdingNames.get(trade.holdingId) ?? COPY.removedHolding;
              const label =
                trade.kind === "buy"
                  ? COPY.bought({ holding })
                  : COPY.sold({ holding });
              return (
                // On touch screens a left swipe reveals Delete in place of
                // its button.
                <li key={trade.id}>
                  <SwipeReveal
                    actions={editDeleteActions({
                      onDelete: () => {
                        onDelete(trade);
                      },
                    })}
                    {...swipeRow(trade.id)}
                  >
                    <div className="flex items-center justify-between gap-3 px-6 py-2">
                      <div className="flex flex-col">
                        <span>{label}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatCalendarDay(trade.date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums">
                          {formatCurrency(trade.amount)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={HIDDEN_ON_TOUCH_SCREENS}
                          aria-label={COPY.deleteLabel({ trade: label })}
                          onClick={() => {
                            onDelete(trade);
                          }}
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </SwipeReveal>
                </li>
              );
            })}
          </ul>
        )}
        {deleteError !== undefined && (
          <p role="alert" className="px-6 text-destructive">
            {deleteError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
