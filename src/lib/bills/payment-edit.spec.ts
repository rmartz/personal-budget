import { describe, expect, it } from "vitest";

import {
  LEDGER,
  makeSavedBillData,
  payments,
  phone,
  record,
  TODAY,
} from "@/lib/bills/bill-tests/fixtures";
import { paymentEditIn } from "@/lib/bills/payment-edit";
import {
  type BudgetLedgerTransaction,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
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
    // Jan 15's $72 has posted by Jan 20.
    const older = paymentEditIn(
      later,
      payment(later, "phone_2027-01-01"),
      { amount: 55, estimated: null },
      "2027-01-20",
    );
    expect(record(older ?? {})).toMatchObject({ periodAmount: 72 });
  });

  it("counts a later payment saved before it posts as no actual", () => {
    const later = editTo(72);
    const older = paymentEditIn(
      later,
      payment(later, "phone_2027-01-01"),
      { amount: 55, estimated: null },
      TODAY,
    );
    expect(record(older ?? {})).toMatchObject({ periodAmount: 55 });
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
