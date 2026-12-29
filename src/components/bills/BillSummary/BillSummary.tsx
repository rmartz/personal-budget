import { BillDueLine } from "@/components/bills/BillDueLine";
import { BILL_SUMMARY_COPY as COPY } from "@/components/bills/BillSummary/BillSummary.copy";
import { repeatText } from "@/components/bills/repeat-text";
import type { BillEntry } from "@/lib/bills/bill-entry";
import { availablePaidFrom, paidFromOf } from "@/lib/expenses/paid-from";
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

/** What pays the Bill, in words; one that is gone reads as the Primary. */
function paidFromText({ accounts, cards, entry }: BillSummaryProps): string {
  const paidFrom = availablePaidFrom(
    paidFromOf(entry.bill.bill ?? {}),
    accounts,
    cards,
  );
  switch (paidFrom.kind) {
    case "account": {
      const account = accounts?.find(({ id }) => id === paidFrom.accountId);
      return account === undefined
        ? COPY.paidFromPrimary
        : COPY.paidFrom({ account: account.name });
    }
    case "card": {
      const card = cards?.find(({ id }) => id === paidFrom.cardId);
      return card === undefined
        ? COPY.chargedToUnknownCard
        : COPY.chargedTo({ card: card.name });
    }
    case "everyday":
      return COPY.paidFromPrimary;
  }
}

/**
 * A Bill's next payment, amount, schedule, what it holds and what pays it.
 * The Bills list and the Bill's own page both show it, so the page always has
 * what the row has.
 */
export function BillSummary(props: BillSummaryProps) {
  const { className, entry } = props;
  const { bill, facts } = entry;
  const repeat = repeatText(bill);
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-0.5 text-xs text-muted-foreground",
        className,
      )}
    >
      {/* Above the row's stretched link, so its warning can be opened. */}
      <span className="relative z-10">
        <BillDueLine facts={facts} />
      </span>
      {repeat !== undefined && (
        <span>
          {COPY.repeats({
            amount: formatCurrency(bill.periodAmount ?? 0),
            repeat,
          })}
        </span>
      )}
      <span>{COPY.setAside({ amount: formatCurrency(facts.heldAmount) })}</span>
      <span>{paidFromText(props)}</span>
    </div>
  );
}
