import { describe, expect, it } from "vitest";

import {
  LEDGER,
  makeSavedBillData,
  payments,
  phone,
} from "@/lib/bills/bill-tests/fixtures";
import { laterPaymentsFollow } from "@/lib/bills/payment-edit";
import {
  type BudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";

function ledgerOf(data: StoredUserData) {
  const stored = payments(data);
  const transactions = Object.keys(stored).map((id) =>
    firebaseToBudgetLedgerTransaction(id, LEDGER, stored[id]),
  );
  const bill = firebaseToBudgetLedgerSavingsGoal(
    "phone",
    LEDGER,
    data.budgetLedgerSavingsGoals?.[LEDGER]?.["phone"],
  );
  const find = (id: string): BudgetLedgerTransaction => {
    const tx = transactions.find((t) => t.id === id);
    if (tx === undefined) throw new Error(`no ${id}`);
    return tx;
  };
  return { bills: [bill], find, transactions };
}

describe("laterPaymentsFollow (#1291)", () => {
  it("is true for a varying Bill's payment with no later actual", () => {
    const { bills, find, transactions } = ledgerOf(makeSavedBillData());
    expect(
      laterPaymentsFollow(find("phone_2027-01-01"), bills, transactions),
    ).toBe(true);
  });

  it("is false for a fixed Bill's payment", () => {
    const { bills, find, transactions } = ledgerOf(
      makeSavedBillData({ ...phone, isFixed: true }),
    );
    expect(
      laterPaymentsFollow(find("phone_2027-01-01"), bills, transactions),
    ).toBe(false);
  });

  it("is false once a later payment holds an actual", () => {
    const { bills, find, transactions } = ledgerOf(makeSavedBillData());
    const withActual = transactions.map((tx) =>
      tx.id === "phone_2027-01-15" ? { ...tx, estimated: undefined } : tx,
    );
    expect(
      laterPaymentsFollow(find("phone_2027-01-01"), bills, withActual),
    ).toBe(false);
  });
});
