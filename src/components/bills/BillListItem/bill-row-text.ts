/** The words a Bill's row shows, from its row facts. */
import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { BILL_LIST_ITEM_COPY as COPY } from "@/components/bills/BillListItem/BillListItem.copy";
import { fundingHint } from "@/lib/bills/bill-funding";
import { repeatOf } from "@/lib/bills/bill-repeat";
import type { BillPayment } from "@/lib/bills/bill-row";
import { formatCalendarDayNoYear, formatIsoMonthName } from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatCurrency } from "@/lib/formatters";

/** "$650 due Mar 3", or "About $60 due Mar 3" for an estimate. */
export function dueText(payment: BillPayment): string {
  const words = {
    amount: formatCurrency(payment.amount),
    day: formatCalendarDayNoYear(payment.dueOn),
  };
  return payment.estimated
    ? COPY.estimatedDueLabel(words)
    : COPY.dueLabel(words);
}

/** How often it repeats, as the Bill dialog names it. */
export function repeatText(bill: FundedBudget): string | undefined {
  const repeat =
    bill.cadence === undefined ? undefined : repeatOf(bill.cadence);
  return repeat === undefined
    ? undefined
    : BILL_DIALOG_COPY.repeatOptions[repeat];
}

/**
 * What it collects a month from `month` on (design section 4a), from what
 * it will hold then: "$100 a month", or "$160 a month until March, then
 * $100".
 */
export function monthlyText(
  bill: FundedBudget,
  heldAtMonthStart: number,
  month: string,
): string | undefined {
  const hint =
    bill.cadence === undefined || bill.periodAmount === undefined
      ? undefined
      : fundingHint(bill.cadence, bill.periodAmount, heldAtMonthStart, month);
  if (hint === undefined) return undefined;
  const amount = formatCurrency(hint.amount);
  return hint.untilMonth !== undefined && hint.thenAmount !== undefined
    ? COPY.monthlySpread({
        amount,
        month: formatIsoMonthName(hint.untilMonth),
        then: formatCurrency(hint.thenAmount),
      })
    : COPY.monthlyHint({ amount });
}
