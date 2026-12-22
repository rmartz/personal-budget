"use client";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { formatCalendarDay } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { CashCapChange } from "@/lib/ledgers/cash-cap";
import type { OpeningCashCap } from "@/lib/ledgers/cash-cap-history";

export interface CashCapChangeRowProps {
  /** A change, or the cap the history opens with (#1161). */
  change: CashCapChange | ({ kind: "opening" } & OpeningCashCap);
  /** How many columns the transaction table has; the row spans them all. */
  columnCount: number;
}

function cashCapChangeLabel(change: CashCapChangeRowProps["change"]) {
  switch (change.kind) {
    case "changed":
      return LEDGER_TRANSACTION_LIST_COPY.cashCapChanged(
        formatCurrency(change.cashCap),
      );
    case "opening":
      return LEDGER_TRANSACTION_LIST_COPY.cashCapOpening({
        cashCap: formatCurrency(change.cashCap),
      });
    case "removed":
      return LEDGER_TRANSACTION_LIST_COPY.cashCapRemoved;
    case "set":
      return LEDGER_TRANSACTION_LIST_COPY.cashCapSet(
        formatCurrency(change.cashCap),
      );
  }
}

/**
 * A cash cap change in a ledger's transaction history: one header cell across
 * every column, labelling the row, with no amount, balance or actions, since
 * a change moves no money.
 */
export function CashCapChangeRow({
  change,
  columnCount,
}: CashCapChangeRowProps) {
  return (
    <tr className="border-b bg-muted/40 last:border-b-0">
      <th
        scope="row"
        colSpan={columnCount}
        className="px-4 py-2 text-left text-sm font-normal text-muted-foreground"
      >
        <span className="whitespace-nowrap">
          {formatCalendarDay(change.day)}
        </span>{" "}
        <span aria-hidden="true">
          {LEDGER_TRANSACTION_LIST_COPY.cashCapChangeSeparator}
        </span>{" "}
        <span className="font-medium text-foreground">
          {cashCapChangeLabel(change)}
        </span>
      </th>
    </tr>
  );
}
