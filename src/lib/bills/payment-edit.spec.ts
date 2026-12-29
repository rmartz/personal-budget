import { describe, expect, it } from "vitest";

import {
  LEDGER,
  makeSavedBillData,
  payments,
  phone,
  record,
  TODAY,
} from "@/lib/bills/bill-tests/fixtures";
import {
  laterPaymentsFollow,
  paymentEditIn,
  transactionsAfterPaymentEdit,
} from "@/lib/bills/payment-edit";
import {
  type BudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";

function payment(data: StoredUserData, id: string): BudgetLedgerTransaction {
  return firebaseToBudgetLedgerTransaction(id, LEDGER, payments(data)[id]);
}

function editTo(amount: number, data = makeSavedBillData()): StoredUserData {
  return (
    paymentEditIn(
      data,
      payment(data, "phone_2027-01-15"),
      { amount, estimated: null },
      TODAY,
    ) ?? {}
  );
}

describe("paymentEditIn (#1291)", () => {
  it("saves the payment's edit", () => {
    expect(payments(editTo(72))["phone_2027-01-15"]).toMatchObject({
      amount: 72,
    });
  });

  it("clears the edited payment's estimate mark", () => {
    expect(
      payments(editTo(72))["phone_2027-01-15"]?.["estimated"],
    ).toBeUndefined();
  });

  it("makes a varying Bill's amount the new actual", () => {
    expect(record(editTo(72))).toMatchObject({ periodAmount: 72 });
  });

  it("leaves a payment it is moved past at its amount", () => {
    const data = makeSavedBillData();
    const edited = paymentEditIn(
      data,
      payment(data, "phone_2027-01-15"),
      { amount: 72, date: "2027-02-01", estimated: null },
      TODAY,
    );
    expect(payments(edited ?? {})["phone_2027-01-29"]).toMatchObject({
      amount: 60,
    });
  });

  it("moves the payments after the edited one to the new amount", () => {
    expect(payments(editTo(72))["phone_2027-01-29"]).toMatchObject({
      amount: 72,
    });
  });

  it("leaves the payments before the edited one as they were", () => {
    expect(payments(editTo(72))["phone_2027-01-01"]).toMatchObject({
      amount: 60,
    });
  });

  it("leaves the Bill's amount on a later payment's actual", () => {
    const later = editTo(72);
    const older = paymentEditIn(
      later,
      payment(later, "phone_2027-01-01"),
      { amount: 55, estimated: null },
      TODAY,
    );
    expect(record(older ?? {})).toMatchObject({ periodAmount: 72 });
  });

  it("leaves a fixed Bill's amount alone", () => {
    const fixed = makeSavedBillData({ ...phone, isFixed: true });
    expect(record(editTo(72, fixed))).toMatchObject({ periodAmount: 60 });
  });

  it("is undefined for a payment that has gone", () => {
    const data = makeSavedBillData();
    const gone = payment(data, "phone_2027-01-15");
    const without = {
      ...data,
      budgetLedgerTransactions: { [LEDGER]: {} },
    };
    expect(paymentEditIn(without, gone, { amount: 72 }, TODAY)).toBeUndefined();
  });
});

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
  return { bill, find, transactions };
}

describe("laterPaymentsFollow (#1291)", () => {
  it("is true for a varying Bill's payment with no later actual", () => {
    const { bill, find, transactions } = ledgerOf(makeSavedBillData());
    expect(
      laterPaymentsFollow(find("phone_2027-01-01"), bill, transactions),
    ).toBe(true);
  });

  it("is false for a fixed Bill's payment", () => {
    const { bill, find, transactions } = ledgerOf(
      makeSavedBillData({ ...phone, isFixed: true }),
    );
    expect(
      laterPaymentsFollow(find("phone_2027-01-01"), bill, transactions),
    ).toBe(false);
  });

  it("is false once a later payment holds an actual", () => {
    const { bill, find, transactions } = ledgerOf(makeSavedBillData());
    const withActual = transactions.map((tx) =>
      tx.id === "phone_2027-01-15" ? { ...tx, estimated: undefined } : tx,
    );
    expect(
      laterPaymentsFollow(find("phone_2027-01-01"), bill, withActual),
    ).toBe(false);
  });
});

describe("transactionsAfterPaymentEdit (#1298)", () => {
  /** Every other payment's amount: as the preview gives it, and as saved. */
  function amountsAfter(
    data: StoredUserData,
    id: string,
    edit: { amount?: number; date?: string },
  ) {
    const { bill, find, transactions } = ledgerOf(data);
    const tx = find(id);
    const change = { amount: tx.amount, date: tx.date, ...edit };
    const amounts = (all: BudgetLedgerTransaction[]) =>
      all.filter((t) => t.id !== id).map((t) => [t.id, t.amount]);
    return {
      previewed: amounts(
        transactionsAfterPaymentEdit(transactions, tx, bill, change, TODAY),
      ),
      saved: amounts(
        ledgerOf(paymentEditIn(data, tx, edit, TODAY) ?? {}).transactions,
      ),
    };
  }

  // The preview must match what the save stores, for each kind of edit.
  it.each([
    ["a new amount", { amount: 72 }, phone],
    ["a new amount on a later day", { amount: 72, date: "2027-02-01" }, phone],
    ["a new day alone", { date: "2027-01-20" }, phone],
    ["a fixed Bill's payment", { amount: 72 }, { ...phone, isFixed: true }],
  ])("gives the other payments the save's amounts: %s", (_, edit, input) => {
    const { previewed, saved } = amountsAfter(
      makeSavedBillData(input),
      "phone_2027-01-15",
      edit,
    );
    expect(previewed).toEqual(saved);
  });

  it("moves no payment once a later one holds an actual, as the save", () => {
    const { previewed, saved } = amountsAfter(editTo(72), "phone_2027-01-01", {
      amount: 55,
    });
    expect(previewed).toContainEqual(["phone_2027-01-29", 72]);
    expect(previewed).toEqual(saved);
  });
});
