import { MONTHLY_TARGET_LINE_COPY } from "@/components/ledger-detail/MonthlyTargetLine/MonthlyTargetLine.copy";
import type { GroupTarget } from "@/lib/budgets/monthly-targets";
import { formatIsoMonthName } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";

export interface MonthlyTargetLineProps {
  /** Which records it totals. */
  kind: "bills" | "budgets";
  target: GroupTarget;
}

/**
 * What this month and the next set out to collect for a ledger's Bills, or
 * for its Budgets (#1354), above their list.
 */
export function MonthlyTargetLine({ kind, target }: MonthlyTargetLineProps) {
  return (
    <p className="text-sm text-muted-foreground">
      {MONTHLY_TARGET_LINE_COPY[kind]({
        amount: formatCurrency(target.thisMonth.amount),
        month: formatIsoMonthName(target.thisMonth.month),
        nextAmount: formatCurrency(target.nextMonth.amount),
        nextMonth: formatIsoMonthName(target.nextMonth.month),
      })}
    </p>
  );
}
