import { InfoTooltip } from "@/components/info-tooltip";
import { MONTHLY_TARGET_LINE_COPY } from "@/components/ledger-detail/MonthlyTargetLine/MonthlyTargetLine.copy";
import { type GroupTarget, largerTarget } from "@/lib/budgets/monthly-targets";
import { formatCurrency } from "@/lib/formatters";

export interface MonthlyTargetLineProps {
  /** Which records it totals. */
  kind: "bills" | "budgets";
  target: GroupTarget;
}

/**
 * What a month sets out to collect for a ledger's Bills, or for its Budgets
 * (#1354), above their list: the larger of this month's total and the next's.
 */
export function MonthlyTargetLine({ kind, target }: MonthlyTargetLineProps) {
  const { hint, label } = MONTHLY_TARGET_LINE_COPY[kind];
  return (
    <p className="text-sm text-muted-foreground">
      {label}{" "}
      <InfoTooltip label={hint}>
        {MONTHLY_TARGET_LINE_COPY.amountAMonth({
          amount: formatCurrency(largerTarget(target)),
        })}
      </InfoTooltip>
    </p>
  );
}
