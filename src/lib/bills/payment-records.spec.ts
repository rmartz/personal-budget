import { describe, expect, it } from "vitest";

import { editBillIn } from "@/lib/bills/bill-edit";
import type { BillInput } from "@/lib/bills/bill-input";
import {
  LEDGER,
  makeSavedBillData,
  NOW,
  payments,
  phone,
  record,
  TODAY,
} from "@/lib/bills/bill-tests/fixtures";
import { duePaymentWrites } from "@/lib/bills/due-payments";
import { paymentEditIn } from "@/lib/bills/payment-edit";
import { skipPaymentIn } from "@/lib/bills/payment-records";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";

const JAN_15 = "phone_2027-01-15";
const LATER = "2026-12-30";
const rent: BillInput = { ...phone, isFixed: true };

const changes = (data: StoredUserData) => record(data)["paymentChanges"];

const skip = (data: StoredUserData, today = TODAY) =>
  skipPaymentIn(data, { id: JAN_15, ledgerId: LEDGER }, today);

function edit(
  data: StoredUserData,
  fields: Record<string, unknown>,
  today = TODAY,
): StoredUserData {
  const tx = firebaseToBudgetLedgerTransaction(
    JAN_15,
    LEDGER,
    payments(data)[JAN_15],
  );
  return paymentEditIn(data, tx, fields, today) ?? {};
}

const editBill = (data: StoredUserData, input: BillInput, today = LATER) =>
  editBillIn(data, LEDGER, "phone", input, today) ?? {};

describe("a change to one payment of a Bill, as stored (#1404)", () => {
  it("keeps a new amount under the day it was entered", () => {
    expect(changes(edit(makeSavedBillData(rent), { amount: 72 }))).toEqual({
      "2027-01-15": { [TODAY]: { amount: 72, date: "2027-01-15" } },
    });
  });

  it("keeps a new day under its due day", () => {
    const moved = edit(makeSavedBillData(rent), { date: "2027-01-20" });
    expect(changes(moved)).toEqual({
      "2027-01-15": { [TODAY]: { amount: 60, date: "2027-01-20" } },
    });
  });

  it("keeps each day's change", () => {
    const once = edit(makeSavedBillData(rent), { amount: 72 });
    expect(changes(edit(once, { amount: 80 }, LATER))).toEqual({
      "2027-01-15": {
        [LATER]: { amount: 80, date: "2027-01-15" },
        [TODAY]: { amount: 72, date: "2027-01-15" },
      },
    });
  });

  it("says a payment put back follows the Bill", () => {
    const once = edit(makeSavedBillData(rent), { amount: 72 });
    expect(changes(edit(once, { amount: 60 }, LATER))).toMatchObject({
      "2027-01-15": { [LATER]: { followsBill: true } },
    });
  });

  it("keeps nothing for a note", () => {
    const noted = edit(makeSavedBillData(rent), { notes: "Autopay" });
    expect(changes(noted)).toBeUndefined();
  });

  it("keeps nothing for a payment already made", () => {
    const paid = edit(
      makeSavedBillData(rent),
      { amount: 72, date: "2027-01-16" },
      "2027-01-20",
    );
    expect(changes(paid)).toBeUndefined();
  });

  // Confirmed at its estimate, it stays there when the Bill's amount changes.
  it("keeps an estimate confirmed before its day", () => {
    const actual = edit(makeSavedBillData(), { amount: 60, estimated: null });
    expect(changes(actual)).toEqual({
      "2027-01-15": { [TODAY]: { amount: 60, date: "2027-01-15" } },
    });
  });
});

describe("skipPaymentIn (#1404)", () => {
  it("removes the payment", () => {
    expect(payments(skip(makeSavedBillData()))[JAN_15]).toBeUndefined();
  });

  it("keeps what the payment was", () => {
    expect(changes(skip(makeSavedBillData()))).toEqual({
      "2027-01-15": {
        [TODAY]: {
          amount: 60,
          date: "2027-01-15",
          skipped: { description: "Phone", estimated: true },
        },
      },
    });
  });

  it("keeps the user's own amount and note, and says they edited it", () => {
    const edited = edit(makeSavedBillData(rent), {
      amount: 72,
      notes: "Autopay",
    });
    expect(changes(skip(edited))).toEqual({
      "2027-01-15": {
        [TODAY]: {
          amount: 72,
          date: "2027-01-15",
          skipped: { description: "Phone", isEdited: true, notes: "Autopay" },
        },
      },
    });
  });

  it("changes nothing for a payment that has gone", () => {
    const once = skip(makeSavedBillData());
    expect(skip(once, LATER)).toBe(once);
  });

  it("is never written again", () => {
    const data = skip(makeSavedBillData());
    const stored = firebaseToBudgetLedgerSavingsGoal(
      "phone",
      LEDGER,
      record(data),
    );
    const again = { ...stored, bill: { nextDueOn: "2027-01-01" } };
    const writes = duePaymentWrites([again], new Map(), new Map(), TODAY, NOW);
    expect(Object.keys(writes)).not.toContain(
      `budgetLedgerTransactions/${LEDGER}/${JAN_15}`,
    );
  });
});

describe("editing a Bill with changed payments (#1404)", () => {
  const monthly: BillInput = {
    ...rent,
    cadence: { anchorOn: "2027-01-15", every: 1, unit: "month" },
  };

  const monthlyFrom20 = {
    anchorOn: "2027-01-20",
    every: 1,
    unit: "month",
  } as const;

  it("leaves a skipped payment skipped at a new amount", () => {
    const skipped = skip(makeSavedBillData(rent));
    const edited = editBill(skipped, { ...rent, periodAmount: 90 });
    expect(changes(edited)).toEqual(changes(skipped));
  });

  it("writes a skipped payment again on a new schedule that has its day", () => {
    const edited = editBill(skip(makeSavedBillData(rent)), monthly);
    expect(changes(edited)).toMatchObject({
      "2027-01-15": { [LATER]: { followsBill: true } },
    });
  });

  it("skips a payment moved past a new schedule", () => {
    const moved = edit(makeSavedBillData(rent), { date: "2027-02-10" });
    const edited = editBill(moved, monthly, "2027-01-18");
    expect(changes(edited)).toMatchObject({
      "2027-01-15": {
        "2027-01-18": { date: "2027-02-10", skipped: { isEdited: true } },
      },
    });
  });

  // Made early, then put back on January 15 once the schedule is monthly on
  // the 20th: only its own record says it is still to pay.
  it("keeps a payment put back on a due day a new schedule doesn't have", () => {
    const early = edit(makeSavedBillData(rent), { date: LATER });
    const rescheduled = editBill(
      early,
      { ...rent, cadence: monthlyFrom20 },
      "2026-12-31",
    );
    const back = edit(rescheduled, { date: "2027-01-15" }, "2027-01-02");
    const renamed = editBill(
      back,
      { ...rent, cadence: monthlyFrom20, name: "Mobile" },
      "2027-01-03",
    );
    const kept = {
      "2027-01-15": { "2027-01-02": { amount: 60, date: "2027-01-15" } },
    };
    expect([changes(back), changes(renamed)]).toMatchObject([kept, kept]);
  });

  // The Bill's amount becomes January 29's $30, and January 15's stays $60.
  it("keeps the amount of a payment before the one a varying Bill follows", () => {
    const data = makeSavedBillData();
    const tx = firebaseToBudgetLedgerTransaction(
      "phone_2027-01-29",
      LEDGER,
      payments(data)["phone_2027-01-29"],
    );
    const edited = paymentEditIn(
      data,
      tx,
      { amount: 30, estimated: null },
      TODAY,
    );
    expect(changes(edited ?? {})).toMatchObject({
      "2027-01-15": { [TODAY]: { amount: 60, date: "2027-01-15" } },
      "2027-01-29": { [TODAY]: { amount: 30, date: "2027-01-29" } },
    });
  });

  it("records a payment changed before changes were recorded", () => {
    const data = edit(makeSavedBillData(rent), { date: "2027-01-20" });
    delete record(data)["paymentChanges"];
    expect(changes(editBill(data, { ...rent, periodAmount: 30 }))).toEqual({
      "2027-01-15": { [LATER]: { amount: 60, date: "2027-01-20" } },
    });
  });

  describe("whose amount the user set and the Bill came to match", () => {
    const LOWERED_ON = "2026-12-31";
    const raise = (data: StoredUserData) =>
      editBill(data, { ...rent, periodAmount: 80 });
    const lower = (data: StoredUserData) =>
      editBill(data, { ...rent, periodAmount: 50 }, LOWERED_ON);
    const matched = raise(edit(makeSavedBillData(rent), { amount: 80 }));

    it("keeps the payment's amount when the Bill is lowered", () => {
      expect(payments(lower(matched))[JAN_15]).toMatchObject({ amount: 80 });
    });

    it("keeps the payment's record when the Bill is lowered", () => {
      expect(changes(lower(matched))).toEqual({
        "2027-01-15": { [TODAY]: { amount: 80, date: "2027-01-15" } },
      });
    });

    it("keeps the amount after a note is added", () => {
      const noted = edit(matched, { notes: "Autopay" }, LATER);
      expect(payments(lower(noted))[JAN_15]).toMatchObject({ amount: 80 });
    });

    it("keeps an amount set before changes were recorded", () => {
      const data = edit(makeSavedBillData(rent), { amount: 80 });
      delete record(data)["paymentChanges"];
      expect(payments(lower(raise(data)))[JAN_15]).toMatchObject({
        amount: 80,
      });
    });

    it("says a payment skipped then was edited", () => {
      expect(changes(skip(matched, LOWERED_ON))).toMatchObject({
        "2027-01-15": { [LOWERED_ON]: { skipped: { isEdited: true } } },
      });
    });
  });

  // January 15's $60 is the Bill's own, kept when January 29's edit gave the
  // Bill $30, so it follows the Bill again once that is $60.
  it("lets an estimate the user never set follow the Bill again", () => {
    const data = makeSavedBillData();
    const tx = firebaseToBudgetLedgerTransaction(
      "phone_2027-01-29",
      LEDGER,
      payments(data)["phone_2027-01-29"],
    );
    const lowered =
      paymentEditIn(data, tx, { amount: 30, estimated: null }, TODAY) ?? {};
    const back = editBill(lowered, { ...phone, periodAmount: 60 });
    const raised = editBill(back, { ...phone, periodAmount: 90 }, "2026-12-31");
    expect(payments(raised)[JAN_15]).toMatchObject({ amount: 90 });
  });

  it("survives a save of the Bill's record", () => {
    const edited = edit(makeSavedBillData(rent), { amount: 72 });
    const renamed = editBill(edited, { ...rent, name: "Mobile" });
    expect(changes(renamed)).toEqual(changes(edited));
  });
});
