import { dueText } from "@/components/bills/BillListItem/bill-row-text";
import { BILL_LIST_ITEM_COPY as COPY } from "@/components/bills/BillListItem/BillListItem.copy";
import { InfoTooltip } from "@/components/info-tooltip/InfoTooltip";
import type { BillRowFacts } from "@/lib/bills/bill-row";

export interface BillDueLineProps {
  facts: Pick<BillRowFacts, "nextPayment" | "overdraws">;
}

/**
 * A Bill's next payment. Amber only when it would take the Ledger's cash
 * below zero.
 */
export function BillDueLine({ facts }: BillDueLineProps) {
  const due = dueText(facts.nextPayment);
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
