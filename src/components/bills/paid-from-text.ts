import { BILL_SUMMARY_COPY as COPY } from "@/components/bills/BillSummary/BillSummary.copy";
import { availablePaidFrom, paidFromOf } from "@/lib/expenses/paid-from";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

/**
 * What pays the Bill, in words; one that is gone reads as the Primary. The
 * accounts and cards are undefined until they load.
 */
export function paidFromText(
  bill: FundedBudget,
  accounts: ReconciliationAccount[] | undefined,
  cards: CreditCard[] | undefined,
): string {
  const paidFrom = availablePaidFrom(
    paidFromOf(bill.bill ?? {}),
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
