"use client";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import {
  ACTIONS_CELL_BG,
  NARROW_ONLY,
  TRANSACTION_ACTIONS_CELL,
  TRANSACTION_AMOUNT_CELL,
  TRANSACTION_DESCRIPTION_CELL,
  TRANSACTION_DIRECTION_CELL,
  WIDE_ONLY_CELL,
} from "@/components/ledger-transactions/narrow-table";
import { HOVER_ROW_ACTIONS_CELL } from "@/components/row-actions/hover-row-actions";
import { cn } from "@/lib/utils";

/**
 * The transaction history's column headings. In a narrow card (#1207) the
 * Date, Type and Balance headings are hidden, and Amount names the balance
 * shown under each amount.
 */
export function LedgerTransactionTableHead() {
  return (
    <thead>
      <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {/* The direction icons (#1427), a column screen readers skip. */}
        <th aria-hidden="true" className={TRANSACTION_DIRECTION_CELL} />
        <th className={WIDE_ONLY_CELL}>
          {LEDGER_TRANSACTION_LIST_COPY.columnDate}
        </th>
        <th className={WIDE_ONLY_CELL}>
          {LEDGER_TRANSACTION_LIST_COPY.columnType}
        </th>
        <th className={TRANSACTION_DESCRIPTION_CELL}>
          {LEDGER_TRANSACTION_LIST_COPY.columnDescription}
        </th>
        <th
          className={cn(
            TRANSACTION_AMOUNT_CELL,
            "whitespace-nowrap text-right",
          )}
        >
          {LEDGER_TRANSACTION_LIST_COPY.columnAmount}{" "}
          {/* The balance shows under each amount in a narrow card. */}
          <span className={cn(NARROW_ONLY, "font-normal")}>
            {LEDGER_TRANSACTION_LIST_COPY.columnBalance}
          </span>
        </th>
        <th className={cn(WIDE_ONLY_CELL, "whitespace-nowrap text-right")}>
          {LEDGER_TRANSACTION_LIST_COPY.columnBalance}
        </th>
        {/* The row's half-muted tint, but opaque, so scrolled headings
            don't show through. */}
        <th
          className={cn(
            TRANSACTION_ACTIONS_CELL,
            ACTIONS_CELL_BG.heading,
            HOVER_ROW_ACTIONS_CELL,
          )}
        >
          <span className="sr-only">
            {LEDGER_TRANSACTION_LIST_COPY.columnActions}
          </span>
        </th>
      </tr>
    </thead>
  );
}
