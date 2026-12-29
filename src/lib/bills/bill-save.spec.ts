import { describe, expect, it } from "vitest";

import { createBillIn } from "@/lib/bills/bill-create";
import { editBillIn } from "@/lib/bills/bill-edit";
import type { BillInput } from "@/lib/bills/bill-input";
import type { StoredUserData } from "@/lib/user-data";

const LEDGER = "ledger-1";
const TODAY = "2026-12-28";
const NOW = new Date("2026-12-28T12:00:00.000Z");

const phone: BillInput = {
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
  isFixed: false,
  name: "Phone",
  periodAmount: 60,
};

function created(input: BillInput = phone, setAside = 0): StoredUserData {
  return createBillIn(
    { budgetLedgerSavingsGoals: {}, budgetLedgerTransactions: {} },
    LEDGER,
    "phone",
    { ...input, setAside },
    TODAY,
    NOW,
  );
}

function payments(
  data: StoredUserData,
): Record<string, Record<string, unknown>> {
  return (data.budgetLedgerTransactions?.[LEDGER] ?? {}) as Record<
    string,
    Record<string, unknown>
  >;
}

function record(data: StoredUserData): Record<string, unknown> {
  return data.budgetLedgerSavingsGoals?.[LEDGER]?.["phone"] as Record<
    string,
    unknown
  >;
}

describe("createBillIn (#1291)", () => {
  it("adds the Bill and writes its payments through the end of next month", () => {
    const data = created();
    expect(Object.keys(payments(data)).sort()).toEqual([
      "phone_2027-01-01",
      "phone_2027-01-15",
      "phone_2027-01-29",
    ]);
    expect(record(data)).toMatchObject({
      bill: { nextDueOn: "2027-02-12" },
      periodAmount: 60,
      refills: true,
    });
  });

  it("marks a varying Bill's payments estimated, and a fixed one's not", () => {
    expect(payments(created())["phone_2027-01-01"]).toMatchObject({
      estimated: true,
    });
    expect(
      payments(created({ ...phone, isFixed: true }))["phone_2027-01-01"],
    ).not.toHaveProperty("estimated");
  });

  it("keeps Already set aside as its opening", () => {
    expect(record(created(phone, 40))).toMatchObject({ openingAmount: 40 });
    expect(record(created(phone, 0))).not.toHaveProperty("openingAmount");
  });
});

describe("editBillIn (#1291)", () => {
  const edit = (data: StoredUserData, input: BillInput) =>
    editBillIn(data, LEDGER, "phone", input, TODAY, NOW);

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

  it("rewrites the unposted payments on a new schedule", () => {
    const edited = edit(created(), {
      ...phone,
      cadence: { anchorOn: "2027-01-10", every: 1, unit: "month" },
    });
    expect(Object.keys(payments(edited ?? {}))).toEqual(["phone_2027-01-10"]);
    expect(record(edited ?? {})).toMatchObject({
      bill: { nextDueOn: "2027-02-10" },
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
