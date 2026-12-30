import type {
  ClosedMonth,
  ClosedMonthExpenseRow,
  ClosedMonthNearbyRow,
} from "@/lib/firebase/schema/closed-months";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type {
  CountedBills,
  PlacedBillPayment,
} from "@/lib/reconciliation/counted-bills";
import type {
  NearbyBills,
  ReconciliationOutcome,
} from "@/lib/reconciliation/reconciliation-types";
import type { ReconciliationEntryValues } from "@/lib/reconciliation/stored-entries";

/** What a month was worked out from as it closes, and the outcome. */
export interface ClosedMonthSource {
  accounts: ReconciliationAccount[];
  /** The month's Bill payments, and those nearby, held or paid (`countedBills`). */
  bills: Pick<CountedBills, "nearby" | "payments">;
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
 * it counted at, and its outcome. Every Bill payment dated in the month is
 * kept as it was, with whether it counted as paid (#1352), so later changes to
 * a payment or its Bill don't reach it. So is each one due just outside the
 * month that it held too (#1360).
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
    expenses: bills.payments.map(paymentRow),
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
    ...(bills.nearby.length > 0 && {
      nearbyExpenses: bills.nearby.map((payment) =>
        nearbyRow(payment, outcome.result?.nearbyBills),
      ),
    }),
    outcome,
    posture,
  };
}

function nearbyRow(
  payment: PlacedBillPayment,
  nearbyBills: NearbyBills | undefined,
): ClosedMonthNearbyRow {
  const held = nearbyBills?.held.find(({ id }) => id === payment.id)?.amount;
  return {
    ...paymentRow(payment),
    ...(held !== undefined && held < payment.amount ? { held } : {}),
  };
}

function paymentRow({
  amount,
  billId,
  date,
  estimated,
  id,
  isPaid,
  ledgerId,
  name,
}: PlacedBillPayment): ClosedMonthExpenseRow {
  return {
    amount,
    billId,
    dueOn: date,
    estimated,
    id,
    ledgerId,
    name,
    ...(isPaid ? { paid: true as const } : {}),
  };
}
