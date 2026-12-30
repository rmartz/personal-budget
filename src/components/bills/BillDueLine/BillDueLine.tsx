import { BILL_DUE_LINE_COPY as COPY } from "@/components/bills/BillDueLine/BillDueLine.copy";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";
import type { BillPayment, BillRowFacts } from "@/lib/bills/bill-row";
import {
  type CalendarDay,
  formatCalendarDayNear,
  todayCalendarDay,
} from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";

export interface BillDueLineProps {
  facts: Pick<BillRowFacts, "nextPayment" | "overdraws">;
  /** Whether the due day needs its year is told from it. */
  today?: CalendarDay;
}

/** "$650 due Mar 3", or "About $60 due Mar 3" for an estimate. */
function dueText(payment: BillPayment, today: CalendarDay): string {
  const words = {
    amount: formatCurrency(payment.amount),
    day: formatCalendarDayNear(payment.dueOn, today),
  };
  return payment.estimated
    ? COPY.estimatedDueLabel(words)
    : COPY.dueLabel(words);
}

/**
 * A Bill's next payment. Amber only when it would take the Ledger's cash
 * below zero.
 */
export function BillDueLine({
  facts,
  today = todayCalendarDay(),
}: BillDueLineProps) {
  const due = dueText(facts.nextPayment, today);
  return facts.overdraws ? (
    // A trigger is a button, which centres its text when it wraps.
    <InfoTooltip
      variant="warning"
      label={COPY.overdrawsWarning}
      className="text-left"
    >
      <span className="text-amber-700 dark:text-amber-400">{due}</span>
    </InfoTooltip>
  ) : (
    <span>{due}</span>
  );
}
