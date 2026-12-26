"use client";

import { Pencil, Trash2 } from "lucide-react";

import { HOLDING_DETAIL_VIEW_COPY as COPY } from "@/components/investments/HoldingDetailView/HoldingDetailView.copy";
import {
  editDeleteActions,
  HIDDEN_ON_TOUCH_SCREENS,
  useSwipeOpenRow,
} from "@/components/swipe-reveal/SwipeReveal";
import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";
import { Button } from "@/components/ui/button";
import { formatCalendarDay } from "@/lib/dates";
import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { formatCurrency } from "@/lib/formatters";
import type {
  HoldingHistoryEvent,
  HoldingHistoryRow,
} from "@/lib/investment-trades/holding-history";

export interface HoldingHistoryTableProps {
  disabled?: boolean;
  onDeleteTrade: (trade: InvestmentTrade) => void;
  onDeleteValue: (entry: HoldingValue) => void;
  onEditTrade: (trade: InvestmentTrade) => void;
  rows: HoldingHistoryRow[];
}

function entryText(event: HoldingHistoryEvent): string {
  if (event.kind === "value") return COPY.enteredValue;
  const amount = formatCurrency(event.trade.amount);
  return event.trade.kind === "sell"
    ? COPY.tradeSold({ amount })
    : COPY.tradeBought({ amount });
}

function rowKey(event: HoldingHistoryEvent): string {
  return event.kind === "value"
    ? `value-${event.entry.id}`
    : `trade-${event.trade.id}`;
}

/**
 * A holding's values and trades, newest first, each with the value it leaves
 * the holding at. A value after a trade is worked out, so it is muted; an
 * entered value is as entered. On a touch screen a left swipe reveals a
 * row's Edit (trades only) and Delete.
 */
export function HoldingHistoryTable({
  disabled = false,
  onDeleteTrade,
  onDeleteValue,
  onEditTrade,
  rows,
}: HoldingHistoryTableProps) {
  const swipeRow = useSwipeOpenRow();
  return (
    // Clips the cells a swipe slides past the table's left edge. Its 4px of
    // padding, which the margin takes back, leaves room for the edge
    // buttons' focus rings.
    <div className="-mx-1 overflow-hidden px-1">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="py-2 font-medium">{COPY.historyDateColumn}</th>
            <th className="py-2 font-medium">{COPY.historyEntryColumn}</th>
            <th className="py-2 text-right font-medium">
              {COPY.historyValueColumn}
            </th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map(({ event, value }) => {
            const date = formatCalendarDay(
              event.kind === "value" ? event.entry.date : event.trade.date,
            );
            const editTrade =
              event.kind === "trade"
                ? () => {
                    onEditTrade(event.trade);
                  }
                : undefined;
            const deleteEntry = () => {
              if (event.kind === "trade") onDeleteTrade(event.trade);
              else onDeleteValue(event.entry);
            };
            return (
              <SwipeRevealRow
                key={rowKey(event)}
                // While a change is saving, the row's actions wait too.
                actions={
                  disabled
                    ? []
                    : editDeleteActions({
                        onEdit: editTrade,
                        onDelete: deleteEntry,
                      })
                }
                className="border-b last:border-b-0"
                {...swipeRow(rowKey(event))}
              >
                <td className="py-2 whitespace-nowrap">{date}</td>
                <td className="py-2">{entryText(event)}</td>
                <td
                  className={
                    event.kind === "value"
                      ? "py-2 text-right tabular-nums"
                      : "py-2 text-right text-muted-foreground tabular-nums"
                  }
                >
                  {value === undefined
                    ? COPY.unknownValue
                    : formatCurrency(value)}
                </td>
                <td className="py-1 text-right whitespace-nowrap">
                  {editTrade !== undefined && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={disabled}
                      aria-label={COPY.editTradeLabel({ date })}
                      className={HIDDEN_ON_TOUCH_SCREENS}
                      onClick={editTrade}
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={disabled}
                    aria-label={
                      event.kind === "trade"
                        ? COPY.deleteTradeLabel({ date })
                        : COPY.deleteValueLabel({ date })
                    }
                    className={HIDDEN_ON_TOUCH_SCREENS}
                    onClick={deleteEntry}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                </td>
              </SwipeRevealRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
