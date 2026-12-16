import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { formatCalendarDay } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import type { CashCapChange } from "@/lib/ledgers/cash-cap";

export interface CashCapChangeRowProps {
  change: CashCapChange;
  /** How many columns the transaction table has; the row spans them all. */
  columnCount: number;
}

function cashCapChangeLabel({ cashCap, previousCashCap }: CashCapChange) {
  if (cashCap === undefined) return LEDGER_TRANSACTION_LIST_COPY.cashCapRemoved;
  return previousCashCap === undefined
    ? LEDGER_TRANSACTION_LIST_COPY.cashCapSet(formatCurrency(cashCap))
    : LEDGER_TRANSACTION_LIST_COPY.cashCapChanged(formatCurrency(cashCap));
}

/**
 * A cash cap change in a ledger's transaction history: one cell across every
 * column, with no amount, balance or actions, since a change moves no money.
 */
export function CashCapChangeRow({
  change,
  columnCount,
}: CashCapChangeRowProps) {
  return (
    <tr className="border-b bg-muted/40 last:border-b-0">
      <td
        colSpan={columnCount}
        className="px-4 py-2 text-sm text-muted-foreground"
      >
        <span className="whitespace-nowrap">
          {formatCalendarDay(change.day)}
        </span>
        <span aria-hidden="true"> · </span>
        <span className="font-medium text-foreground">
          {cashCapChangeLabel(change)}
        </span>
      </td>
    </tr>
  );
}
