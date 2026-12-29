import { describe, expect, it } from "vitest";

import { newBillRecord } from "@/lib/bills/bill-create";
import { editBillIn } from "@/lib/bills/bill-edit";
import type { BillInput } from "@/lib/bills/bill-input";
import {
  created,
  LEDGER,
  payments,
  phone,
  record,
  TODAY,
} from "@/lib/bills/bill-tests/fixtures";
import type { StoredUserData } from "@/lib/user-data";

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
    const data = edit(created(), {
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

  it("leaves an edited payment as the user left it", () => {
    const data = created();
    const stored = payments(data);
    stored["phone_2027-01-15"] = {
      ...stored["phone_2027-01-15"],
      amount: 72,
    };
    delete stored["phone_2027-01-15"]["estimated"];
    const edited = edit(data, { ...phone, periodAmount: 65 });
    expect(payments(edited ?? {})["phone_2027-01-15"]).toMatchObject({
      amount: 72,
    });
  });

  it("keeps a skipped payment skipped on the same schedule", () => {
    const data = created();
    delete payments(data)["phone_2027-01-15"];
    const edited = edit(data, { ...phone, periodAmount: 65 });
    expect(payments(edited ?? {})).not.toHaveProperty("phone_2027-01-15");
  });

  it("removes the unposted payments on a new schedule", () => {
    const edited = edit(created(), {
      ...phone,
      cadence: { anchorOn: "2027-01-10", every: 1, unit: "month" },
    });
    expect(Object.keys(payments(edited ?? {}))).toEqual([]);
  });

  it("moves its next due day to the new schedule, for the server to write", () => {
    const edited = edit(created(), {
      ...phone,
      cadence: { anchorOn: "2027-01-10", every: 1, unit: "month" },
    });
    expect(record(edited ?? {})).toMatchObject({
      bill: { nextDueOn: "2027-01-10" },
    });
  });

  // A new schedule would move nextDueOn back and write skipped ones again.
  it("keeps the schedule when the anchor moves by whole periods", () => {
    const before = created();
    const edited = edit(before, {
      ...phone,
      cadence: { ...phone.cadence, anchorOn: "2026-12-18" },
    });
    expect(record(edited ?? {})["bill"]).toEqual(record(before)["bill"]);
  });

  it("keeps a payment due today on the new schedule", () => {
    const edited = edit(created(), {
      ...phone,
      cadence: { anchorOn: TODAY, every: 1, unit: "month" },
    });
    expect(record(edited ?? {})).toMatchObject({
      bill: { nextDueOn: TODAY },
    });
  });

  it("leaves the payments up to an edited one as they are", () => {
    const edited = editBillIn(
      created(),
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
      created(),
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
