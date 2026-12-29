import { newBillRecord } from "@/lib/bills/bill-create";
import type { BillInput } from "@/lib/bills/bill-input";
import { duePaymentWrites } from "@/lib/bills/due-payments";
import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
} from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn, withPathWrites } from "@/lib/user-data-paths";

export const LEDGER = "ledger-1";
export const TODAY = "2026-12-28";
export const NOW = new Date("2026-12-28T12:00:00.000Z");

export const phone: BillInput = {
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
  isFixed: false,
  name: "Phone",
  periodAmount: 60,
};

/** A saved Bill, with the payments the server writes for it. */
export function makeSavedBillData(input: BillInput = phone): StoredUserData {
  const bill: BudgetLedgerSavingsGoal = {
    ...newBillRecord({ ...input, setAside: 0 }, TODAY),
    closedPeriods: [],
    createdAt: TODAY,
    id: "phone",
    ledgerId: LEDGER,
    priority: 1,
  };
  const data = {
    budgetLedgerSavingsGoals: {
      [LEDGER]: { phone: budgetLedgerSavingsGoalToFirebase(bill) },
    },
    budgetLedgerTransactions: {},
  };
  const { ids, transactions } = ledgerTransactionsIn(data, LEDGER);
  return withPathWrites(
    data,
    duePaymentWrites(
      [bill],
      new Map([[LEDGER, transactions]]),
      new Map([[LEDGER, ids]]),
      TODAY,
      NOW,
    ),
  );
}

export function payments(
  data: StoredUserData,
): Record<string, Record<string, unknown>> {
  return (data.budgetLedgerTransactions?.[LEDGER] ?? {}) as Record<
    string,
    Record<string, unknown>
  >;
}

export function record(data: StoredUserData): Record<string, unknown> {
  return data.budgetLedgerSavingsGoals?.[LEDGER]?.["phone"] as Record<
    string,
    unknown
  >;
}
