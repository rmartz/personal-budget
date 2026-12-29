import { describe, expect, it } from "vitest";

import { newBillRecord } from "@/lib/bills/bill-create";
import { editBillIn, editedUpcomingPayments } from "@/lib/bills/bill-edit";
import type { BillInput } from "@/lib/bills/bill-input";
import {
  LEDGER,
  makeSavedBillData,
  payments,
  phone,
  record,
  TODAY,
} from "@/lib/bills/bill-tests/fixtures";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn } from "@/lib/user-data-paths";

describe("newBillRecord (#1291)", () => {
  it("is due first on its first due day from today", () => {
    expect(newBillRecord({ ...phone, setAside: 0 }, TODAY)).toMatchObject({
      bill: { nextDueOn: "2027-01-01" },
      periodAmount: 60,
      refills: true,
    });
  });

  it("keeps Already set aside as its opening", () => {
    expect(newBillRecord({ ...phone, setAside: 40 }, TODAY)).toMatchObject({
      openingAmount: 40,
    });
  });

  it("has no opening with nothing set aside", () => {
    expect(newBillRecord({ ...phone, setAside: 0 }, TODAY)).not.toHaveProperty(
      "openingAmount",
    );
  });
});

describe("editBillIn (#1291)", () => {
  const edit = (data: StoredUserData, input: BillInput) =>
    editBillIn(data, LEDGER, "phone", input, TODAY);

  it("moves unedited payments to a new amount in place", () => {
    const data = edit(makeSavedBillData(), {
      ...phone,
      name: "Mobile",
      periodAmount: 65,
    });
    expect(payments(data ?? {})["phone_2027-01-15"]).toMatchObject({
      amount: 65,
      description: "Mobile",
      estimated: true,
    });
  });

  /** A saved Bill whose Jan 15 payment the user edited to $72. */
  function withEditedPayment(): StoredUserData {
    const data = makeSavedBillData();
    const stored = payments(data);
    stored["phone_2027-01-15"] = {
      ...stored["phone_2027-01-15"],
      amount: 72,
    };
    delete stored["phone_2027-01-15"]["estimated"];
    return data;
  }

  it("leaves an edited payment as the user left it", () => {
    const edited = edit(withEditedPayment(), { ...phone, periodAmount: 65 });
    expect(payments(edited ?? {})["phone_2027-01-15"]).toMatchObject({
      amount: 72,
    });
  });

  it("replaces an edited payment too on a new schedule", () => {
    const edited = edit(withEditedPayment(), {
      ...phone,
      cadence: { anchorOn: "2027-01-10", every: 1, unit: "month" },
    });
    expect(payments(edited ?? {})).not.toHaveProperty("phone_2027-01-15");
  });

  it("counts the edited payments a new schedule replaces", () => {
    const data = withEditedPayment();
    const bill = firebaseToBudgetLedgerSavingsGoal(
      "phone",
      LEDGER,
      record(data),
    );
    const { transactions } = ledgerTransactionsIn(data, LEDGER);
    expect(
      editedUpcomingPayments(bill, transactions, TODAY).map((tx) => tx.id),
    ).toEqual(["phone_2027-01-15"]);
  });

  it("keeps a payment's fields it doesn't change", () => {
    const data = makeSavedBillData();
    payments(data)["phone_2027-01-15"] = {
      ...payments(data)["phone_2027-01-15"],
      laterField: "kept",
    };
    const edited = edit(data, { ...phone, periodAmount: 65 });
    expect(payments(edited ?? {})["phone_2027-01-15"]).toMatchObject({
      laterField: "kept",
    });
  });

  it("keeps a skipped payment skipped on the same schedule", () => {
    const data = makeSavedBillData();
    delete payments(data)["phone_2027-01-15"];
    const edited = edit(data, { ...phone, periodAmount: 65 });
    expect(payments(edited ?? {})).not.toHaveProperty("phone_2027-01-15");
  });

  it("removes the unposted payments on a new schedule", () => {
    const edited = edit(makeSavedBillData(), {
      ...phone,
      cadence: { anchorOn: "2027-01-10", every: 1, unit: "month" },
    });
    expect(Object.keys(payments(edited ?? {}))).toEqual([]);
  });

  it("moves its next due day to the new schedule, for the server to write", () => {
    const edited = edit(makeSavedBillData(), {
      ...phone,
      cadence: { anchorOn: "2027-01-10", every: 1, unit: "month" },
    });
    expect(record(edited ?? {})).toMatchObject({
      bill: { nextDueOn: "2027-01-10" },
    });
  });

  // A new schedule would move nextDueOn back and write skipped ones again.
  it("keeps the schedule when the anchor moves by whole periods", () => {
    const before = makeSavedBillData();
    const edited = edit(before, {
      ...phone,
      cadence: { ...phone.cadence, anchorOn: "2026-12-18" },
    });
    expect(record(edited ?? {})["bill"]).toEqual(record(before)["bill"]);
  });

  it("keeps a payment due today on the new schedule", () => {
    const edited = edit(makeSavedBillData(), {
      ...phone,
      cadence: { anchorOn: TODAY, every: 1, unit: "month" },
    });
    expect(record(edited ?? {})).toMatchObject({
      bill: { nextDueOn: TODAY },
    });
  });

  it("leaves the payments up to an edited one as they are", () => {
    const edited = editBillIn(
      makeSavedBillData(),
      LEDGER,
      "phone",
      { ...phone, periodAmount: 72 },
      TODAY,
      "2027-01-15",
    );
    expect(payments(edited ?? {})["phone_2027-01-01"]).toMatchObject({
      amount: 60,
    });
  });

  it("moves the payments after an edited one to its amount", () => {
    const edited = editBillIn(
      makeSavedBillData(),
      LEDGER,
      "phone",
      { ...phone, periodAmount: 72 },
      TODAY,
      "2027-01-15",
    );
    expect(payments(edited ?? {})["phone_2027-01-29"]).toMatchObject({
      amount: 72,
    });
  });

  it("is undefined for a Bill that has gone", () => {
    expect(
      edit(
        { budgetLedgerSavingsGoals: {}, budgetLedgerTransactions: {} },
        phone,
      ),
    ).toBeUndefined();
  });
});
