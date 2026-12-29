import type { ClosedMonth } from "@/lib/firebase/schema/closed-months";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { CountedBillPayment } from "@/lib/reconciliation/counted-bills";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";

/** What a month was worked out from as it closes, and the outcome. */
export interface ClosedMonthSource {
  accounts: ReconciliationAccount[];
  /** The Bill payments the outcome counted (`countedBills`). */
  bills: readonly CountedBillPayment[];
  cards: CreditCard[];
  entries: ReconciliationEntryValues;
  holdings: InvestmentAccount[];
  /**
   * What each holding with no balance entered counted at (#1080); see
   * `ReconciliationInputs.estimatedHoldingBalances`.
   */
  holdingEstimates?: Record<string, number>;
  outcome: ReconciliationOutcome;
  posture: Posture;
}

/**
 * The month as fixed history: each row it listed, with its name and the value
 * it counted at, and its outcome. Every Bill payment the outcome counted is
 * kept as it was, so later changes to the payment or its Bill don't reach it.
 */
export function buildClosedMonth(
  {
    accounts,
    bills,
    cards,
    entries,
    holdingEstimates,
    holdings,
    outcome,
    posture,
  }: ClosedMonthSource,
  closedAt: Date,
): ClosedMonth {
  return {
    accounts: accounts.map(({ id, name }) => ({
      balance: entries.accountBalances[id],
      id,
      name,
    })),
    alreadyInvested: entries.alreadyInvestedThisMonth,
    cards: cards.map(({ id, name }) => ({
      ...entries.cardBalances[id],
      id,
      name,
    })),
    closedAt,
    expenses: bills.map(
      ({ amount, billId, date, estimated, id, ledgerId, name }) => ({
        amount,
        billId,
        dueOn: date,
        estimated,
        id,
        ledgerId,
        name,
      }),
    ),
    // A holding counts at its estimate where no balance was entered, as an
    // expense counts at its expected amount, and is kept marked as such.
    holdings: holdings.map(({ id, name }) => {
      const entered = entries.holdingBalances[id];
      const estimate =
        entered === undefined ? holdingEstimates?.[id] : undefined;
      return {
        balance: entered ?? estimate,
        estimated: estimate !== undefined,
        id,
        name,
      };
    }),
    outcome,
    posture,
  };
}
