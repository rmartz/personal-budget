/** The words a Bill's row shows, from its row facts. */
import { fundingText } from "@/components/bills/funding-text";
import { fundingHint } from "@/lib/bills/bill-funding";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

/**
 * What it collects a month from `month` on (design section 4a), projected
 * from `projectedFrom` (`BillRowFacts.projectedFromAmount`, `fundingText`).
 */
export function monthlyText(
  bill: FundedBudget,
  projectedFrom: number,
  month: string,
): string | undefined {
  const hint =
    bill.cadence === undefined || bill.periodAmount === undefined
      ? undefined
      : fundingHint(bill.cadence, bill.periodAmount, projectedFrom, month);
  return hint === undefined ? undefined : fundingText(hint);
}
