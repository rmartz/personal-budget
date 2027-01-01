/** The words a Bill's row shows, from its row facts. */
import {
  fundingText,
  showsUsualMonthlyAmount,
} from "@/components/bills/funding-text";
import { fundingHint } from "@/lib/bills/bill-funding";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import { roundToWholeDollars } from "@/lib/formatters";

/**
 * What it collects a month from `month` on (design section 4a), projected
 * from `projectedFromAmount` (`BillRowFacts`, `fundingText`). Undefined when
 * it would only repeat `nextAmount`, the payment its row already shows: a
 * monthly Bill at its usual amount, with no later amount to name (#1434).
 */
export function monthlyText(
  bill: FundedBudget,
  {
    nextAmount,
    projectedFromAmount,
  }: { nextAmount: number; projectedFromAmount: number },
  month: string,
): string | undefined {
  const hint =
    bill.cadence === undefined || bill.periodAmount === undefined
      ? undefined
      : fundingHint(
          bill.cadence,
          bill.periodAmount,
          projectedFromAmount,
          month,
        );
  if (hint === undefined) return undefined;
  const repeatsPayment =
    showsUsualMonthlyAmount(bill, nextAmount) &&
    hint.untilMonth === undefined &&
    roundToWholeDollars(hint.amount, "cost") ===
      roundToWholeDollars(nextAmount, "cost");
  return repeatsPayment ? undefined : fundingText(hint);
}
