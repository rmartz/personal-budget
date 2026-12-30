/**
 * What a Bill collects a month, as its dialog and its row both say it
 * (design section 4a), in whole dollars since it is a projection, unless
 * that would read "$0".
 */
import { BILL_FUNDING_COPY as COPY } from "@/components/bills/copy";
import type { FundingHint } from "@/lib/bills/bill-funding";
import { formatIsoMonthName } from "@/lib/dates";
import { formatCurrency, formatWholeCurrency } from "@/lib/formatters";

const aboutAmount = (amount: number) =>
  amount > 0 && amount < 0.5
    ? formatCurrency(amount)
    : formatWholeCurrency(amount);

/** "About $100 a month", or "About $160 a month until March, then $100". */
export function fundingText(hint: FundingHint): string {
  const amount = aboutAmount(hint.amount);
  return hint.untilMonth !== undefined && hint.thenAmount !== undefined
    ? COPY.aboutMonthlyUntil({
        amount,
        month: formatIsoMonthName(hint.untilMonth),
        then: aboutAmount(hint.thenAmount),
      })
    : COPY.aboutMonthly({ amount });
}
