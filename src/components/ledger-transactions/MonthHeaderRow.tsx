"use client";

import { formatIsoMonthLong } from "@/lib/dates";

export interface MonthHeaderRowProps {
  /** How many columns the transaction table has; the row spans them all. */
  columnCount: number;
  /** The month, as `YYYY-MM`. */
  month: string;
}

/**
 * The header of a month in a ledger's transaction history, styled like a
 * cash cap change row: one header cell across every column, naming the month
 * whose rows follow. Its top border separates it from the row above, even a
 * cash cap change with the same tint (#1069); the table's collapsed borders
 * merge it with that row's own border, so the line is never doubled.
 */
export function MonthHeaderRow({ columnCount, month }: MonthHeaderRowProps) {
  return (
    <tr className="border-y bg-muted/40">
      <th
        scope="rowgroup"
        colSpan={columnCount}
        className="px-4 py-2 text-left text-sm font-semibold text-foreground"
      >
        {formatIsoMonthLong(month)}
      </th>
    </tr>
  );
}
