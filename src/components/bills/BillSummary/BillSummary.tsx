import { BillDueLine } from "@/components/bills/BillDueLine";
import { BILL_SUMMARY_COPY as COPY } from "@/components/bills/BillSummary/BillSummary.copy";
import { costText } from "@/components/bills/funding-text";
import { paidFromText } from "@/components/bills/paid-from-text";
import { repeatText } from "@/components/bills/repeat-text";
import type { BillEntry } from "@/lib/bills/bill-entry";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface BillSummaryProps {
  /** Undefined until the accounts load. */
  accounts: ReconciliationAccount[] | undefined;
  /** Undefined until the cards load. */
  cards: CreditCard[] | undefined;
  className?: string;
  entry: BillEntry;
}

/**
 * A Bill's next payment, amount, schedule, average monthly cost, what it
 * holds and what pays it. The Bill's own page shows it, so the page has all
 * that its list row has.
 */
export function BillSummary({
  accounts,
  cards,
  className,
  entry,
}: BillSummaryProps) {
  const { bill, facts } = entry;
  const repeat = repeatText(bill);
  const cost = costText(bill, facts);
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-0.5 text-xs text-muted-foreground",
        className,
      )}
    >
      <BillDueLine facts={facts} />
      {repeat !== undefined && (
        <span>
          {COPY.repeats({
            amount: formatCurrency(bill.periodAmount ?? 0),
            repeat,
          })}
        </span>
      )}
      {cost !== undefined && <span>{cost}</span>}
      <span>{COPY.setAside({ amount: formatCurrency(facts.heldAmount) })}</span>
      <span>{paidFromText(entry.bill, accounts, cards)}</span>
    </div>
  );
}
