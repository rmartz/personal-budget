import { BILL_PAID_FROM_COPY as COPY } from "@/components/bills/copy";
import {
  availablePaidFrom,
  type ExpensePaidFrom,
  paidFromOf,
} from "@/lib/expenses/paid-from";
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
  return paidFromChoiceText(paidFromOf(bill.bill ?? {}), accounts, cards);
}

/** `paidFromText` for a choice not saved yet. */
export function paidFromChoiceText(
  choice: ExpensePaidFrom,
  accounts: ReconciliationAccount[] | undefined,
  cards: CreditCard[] | undefined,
): string {
  const paidFrom = availablePaidFrom(choice, accounts, cards);
  switch (paidFrom.kind) {
    case "account": {
      const account = accounts?.find(({ id }) => id === paidFrom.accountId);
      return account === undefined
        ? COPY.primary
        : COPY.account({ account: account.name });
    }
    case "card": {
      const card = cards?.find(({ id }) => id === paidFrom.cardId);
      return card === undefined
        ? COPY.unknownCard
        : COPY.card({ card: card.name });
    }
    case "everyday":
      return COPY.primary;
  }
}
