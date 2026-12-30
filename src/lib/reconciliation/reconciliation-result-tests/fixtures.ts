import { Posture } from "@/lib/firebase/schema/investments";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import type { ReconciliationInputs } from "@/lib/reconciliation/reconciliation-types";

export const checking: ReconciliationAccount = {
  id: "checking",
  name: "Checking",
  targetFloat: 1000,
  tier: ReconciliationAccountTier.ShortTerm,
};
export const savings: ReconciliationAccount = {
  id: "savings",
  name: "Savings",
  targetFloat: 2000,
  tier: ReconciliationAccountTier.Reserve,
};
export const moneyMarket: ReconciliationAccount = {
  id: "mm",
  name: "Money market",
  tier: ReconciliationAccountTier.LongTerm,
};
/** $1,600, posted on the day the balances were entered. */
export const rent = makeBillPayment();
const ENTERED_ON = "2026-12-01";

export function makeInputs(
  overrides: Partial<ReconciliationInputs> = {},
): ReconciliationInputs {
  return {
    accountBalances: { checking: 3000, mm: 5000, savings: 1000 },
    accounts: [checking, savings, moneyMarket],
    alreadyInvestedThisMonth: 0,
    billPayments: [rent],
    cardBalances: {},
    cards: [],
    cashEnteredOn: {
      checking: ENTERED_ON,
      mm: ENTERED_ON,
      savings: ENTERED_ON,
    },
    // Holdings match the ledgers' month-start portion of 300 exactly.
    holdingBalances: { bonds: 100, stocks: 200 },
    holdings: [
      { id: "stocks", targetPercent: 60 },
      { id: "bonds", targetPercent: 40 },
    ],
    // $300 invested at the month's start, $200 more this month.
    ledgers: [
      {
        cashBalance: 100,
        investmentBalance: 500,
        ledgerId: "ledger",
        monthlyInvestmentTarget: 200,
      },
    ],
    month: "2026-12",
    posture: Posture.Balanced,
    ...overrides,
  };
}

export function resultOf(overrides: Partial<ReconciliationInputs> = {}) {
  const { result } = calculateReconciliation(makeInputs(overrides));
  if (!result) throw new Error("Expected a complete reconciliation");
  return result;
}

export const balances = makeInputs().holdingBalances;
