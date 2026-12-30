import { DEPOSITS_NEEDED_LINE_COPY } from "@/components/ledger-detail/DepositsNeededLine/DepositsNeededLine.copy";
import type { GroupNeed } from "@/lib/budgets/deposits-needed";
import { formatIsoMonthName } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";

export interface DepositsNeededLineProps {
  /** Which records it totals. */
  kind: "bills" | "budgets";
  need: GroupNeed;
}

/**
 * What a ledger's Bills, or its Budgets, need from this month's deposits and
 * from the next's (#1354), above their list. Neutral: needing money isn't a
 * warning.
 */
export function DepositsNeededLine({ kind, need }: DepositsNeededLineProps) {
  return (
    <p className="text-sm text-muted-foreground">
      {DEPOSITS_NEEDED_LINE_COPY[kind]({
        amount: formatCurrency(need.thisMonth.amount),
        month: formatIsoMonthName(need.thisMonth.month),
        nextAmount: formatCurrency(need.nextMonth.amount),
        nextMonth: formatIsoMonthName(need.nextMonth.month),
      })}
    </p>
  );
}
