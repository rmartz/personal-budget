import type {
  ClosedMonth,
  ClosedMonthExpenseRow,
} from "@/lib/firebase/schema/closed-months";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { paymentsByMonth } from "@/lib/reconciliation/month-bills";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";

/** What a month was worked out from as it closes, and the outcome. */
export interface ClosedMonthSource {
  accounts: ReconciliationAccount[];
  /** The Bill payments around the month (`countedBills`). */
  bills: readonly PlacedBillPayment[];
  cards: CreditCard[];
  entries: ReconciliationEntryValues;
  holdings: InvestmentAccount[];
  /**
   * What each holding with no balance entered counted at (#1080); see
   * `ReconciliationInputs.estimatedHoldingBalances`.
   */
  holdingEstimates?: Record<string, number>;
  /** `YYYY-MM` */
  month: string;
  outcome: ReconciliationOutcome;
  posture: Posture;
}

/**
 * The month as fixed history: each row it listed, with its name and the value
 * it counted at, and its outcome. Every Bill payment dated in the month is
 * kept as it was, and apart from them the ones of other months it counted, so
 * later changes to a payment or its Bill don't reach it.
 */
export function buildClosedMonth(
  {
    accounts,
    bills,
    cards,
    entries,
    holdingEstimates,
    holdings,
    month,
    outcome,
    posture,
  }: ClosedMonthSource,
  closedAt: Date,
): ClosedMonth {
  const { earlier, inMonth, upcoming } = paymentsByMonth(bills, month);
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
    expenses: inMonth.map(paymentRow),
    // A holding counts at its estimate where no balance was entered, as a
    // Bill counts at its estimate, and is kept marked as such.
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
    otherMonthExpenses: [...earlier, ...upcoming].map(paymentRow),
    outcome,
    posture,
  };
}

function paymentRow({
  amount,
  billId,
  date,
  estimated,
  id,
  ledgerId,
  name,
  uncounted,
}: PlacedBillPayment): ClosedMonthExpenseRow {
  return {
    amount,
    billId,
    dueOn: date,
    estimated,
    id,
    ledgerId,
    name,
    ...(uncounted !== undefined ? { uncounted } : {}),
  };
}
