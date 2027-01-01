/** The words a Bill's row shows, from its row facts. */
import { fundingText } from "@/components/bills/funding-text";
import { fundingHint } from "@/lib/bills/bill-funding";
import type { HintProjection } from "@/lib/bills/edit-projection";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

/**
 * What it collects a month from `month` on (design section 4a), projected
 * from the row facts' projected figures (`BillRowFacts`, `fundingText`).
 */
export function monthlyText(
  bill: FundedBudget,
  { projectedChangesCents, projectedFromAmount }: HintProjection,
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
          projectedChangesCents,
        );
  return hint === undefined ? undefined : fundingText(hint);
}
