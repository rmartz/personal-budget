import { Pencil, Trash2 } from "lucide-react";

import { HOLDING_DETAIL_VIEW_COPY as COPY } from "@/components/investments/HoldingDetailView/HoldingDetailView.copy";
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
 * entered value is as entered.
 */
export function HoldingHistoryTable({
  disabled = false,
  onDeleteTrade,
  onDeleteValue,
  onEditTrade,
  rows,
}: HoldingHistoryTableProps) {
  return (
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
          return (
            <tr key={rowKey(event)} className="border-b last:border-b-0">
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
                {event.kind === "trade" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={disabled}
                    aria-label={COPY.editTradeLabel({ date })}
                    onClick={() => {
                      onEditTrade(event.trade);
                    }}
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
                  onClick={() => {
                    if (event.kind === "trade") onDeleteTrade(event.trade);
                    else onDeleteValue(event.entry);
                  }}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
