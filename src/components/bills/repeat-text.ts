import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { repeatOf } from "@/lib/bills/bill-repeat";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

/** How often it repeats, as the Bill dialog names it. */
export function repeatText(bill: FundedBudget): string | undefined {
  const repeat =
    bill.cadence === undefined ? undefined : repeatOf(bill.cadence);
  return repeat === undefined
    ? undefined
    : BILL_DIALOG_COPY.repeatOptions[repeat];
}
