/**
 * What a Bill collects a month, as its dialog and its Ledger's row say it
 * (design section 4a), and what it costs a month on average, as the Bills
 * page and its own page say it (#1349). The two differ while a Bill catches
 * up, so each has its own words. Both are costs, so both round up to the
 * dollar.
 */
import { BILL_COST_COPY, BILL_FUNDING_COPY } from "@/components/bills/copy";
import { type FundingHint, monthlyCost } from "@/lib/bills/bill-funding";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import { formatIsoMonthName } from "@/lib/dates";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { formatWholeCurrency } from "@/lib/formatters";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * Whether a Bill repeats once a month and its next payment is its usual
 * amount, so the payment beside a monthly figure already says what the Bill
 * comes to a month (#1434). False once that payment was edited to another
 * amount.
 */
export function showsUsualMonthlyAmount(
  { cadence, periodAmount }: Pick<FundedBudget, "cadence" | "periodAmount">,
  nextAmount: number,
): boolean {
  return (
    cadence?.unit === "month" &&
    cadence.every === 1 &&
    periodAmount !== undefined &&
    dollarsToWholeCents(nextAmount) === dollarsToWholeCents(periodAmount)
  );
}

/**
 * "About $100 a month", or "About $160 a month until March, then $100". With
 * `repeat`, how often the Bill repeats comes first: "Yearly, about $100 a
 * month".
 */
export function fundingText(hint: FundingHint, repeat?: string): string {
  const amount = formatWholeCurrency(hint.amount, "cost");
  if (hint.untilMonth === undefined || hint.thenAmount === undefined) {
    return repeat === undefined
      ? BILL_FUNDING_COPY.aboutMonthly({ amount })
      : BILL_FUNDING_COPY.repeatAboutMonthly({ amount, repeat });
  }
  const change = {
    amount,
    month: formatIsoMonthName(hint.untilMonth),
    then: formatWholeCurrency(hint.thenAmount, "cost"),
  };
  return repeat === undefined
    ? BILL_FUNDING_COPY.aboutMonthlyUntil(change)
    : BILL_FUNDING_COPY.repeatAboutMonthlyUntil({ ...change, repeat });
}

/**
 * "Avg. $100 a month". Undefined for a monthly Bill, unless its next
 * payment was edited, so the amount beside it isn't the usual one.
 */
export function costText(
  bill: Pick<FundedBudget, "cadence" | "periodAmount">,
  { nextPayment }: Pick<BillRowFacts, "nextPayment">,
): string | undefined {
  const { cadence, periodAmount } = bill;
  if (cadence === undefined || periodAmount === undefined) return undefined;
  return showsUsualMonthlyAmount(bill, nextPayment.amount)
    ? undefined
    : BILL_COST_COPY.averages({
        amount: formatWholeCurrency(monthlyCost(cadence, periodAmount), "cost"),
      });
}
