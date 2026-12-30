/**
 * What a Bill collects a month, as its dialog and its Ledger's row say it
 * (design section 4a), and what it costs a month on average, as the Bills
 * page and its own page say it (#1349). The two differ while a Bill catches
 * up, so each has its own words. Both are rounded to the dollar, unless that
 * would read "$0".
 */
import { BILL_COST_COPY, BILL_FUNDING_COPY } from "@/components/bills/copy";
import { type FundingHint, monthlyCost } from "@/lib/bills/bill-funding";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { formatIsoMonthName } from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatCurrency, formatWholeCurrency } from "@/lib/formatters";

const roundedAmount = (amount: number) =>
  amount > 0 && amount < 0.5
    ? formatCurrency(amount)
    : formatWholeCurrency(amount);

/** "About $100 a month", or "About $160 a month until March, then $100". */
export function fundingText(hint: FundingHint): string {
  const amount = roundedAmount(hint.amount);
  return hint.untilMonth !== undefined && hint.thenAmount !== undefined
    ? BILL_FUNDING_COPY.aboutMonthlyUntil({
        amount,
        month: formatIsoMonthName(hint.untilMonth),
        then: roundedAmount(hint.thenAmount),
      })
    : BILL_FUNDING_COPY.aboutMonthly({ amount });
}

/**
 * "Avg. $100 a month". Undefined for a monthly Bill, unless its next
 * payment was edited, so the amount beside it isn't the usual one.
 */
export function costText(
  { cadence, periodAmount }: Pick<FundedBudget, "cadence" | "periodAmount">,
  { nextPayment }: Pick<BillRowFacts, "nextPayment">,
): string | undefined {
  if (cadence === undefined || periodAmount === undefined) return undefined;
  const isMonthly = cadence.unit === "month" && cadence.every === 1;
  return isMonthly && nextPayment.amount === periodAmount
    ? undefined
    : BILL_COST_COPY.averages({
        amount: roundedAmount(monthlyCost(cadence, periodAmount)),
      });
}
