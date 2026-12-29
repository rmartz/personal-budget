import { describe, expect, it } from "vitest";

import {
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";

const storedBill = {
  bill: { nextDueOn: "2027-01-01", payingAccountId: "checking" },
  cadence: { anchorOn: "2027-01-01", every: 2, unit: "week" },
  name: "Phone",
  periodAmount: 60,
  priority: 1,
  refills: true,
};

const read = (data: unknown) =>
  firebaseToBudgetLedgerSavingsGoal("phone", "ledger-1", data);

describe("a Budget with a cadence, and a Bill (#1291)", () => {
  it("reads and writes back a Bill unchanged", () => {
    expect(budgetLedgerSavingsGoalToFirebase(read(storedBill))).toEqual(
      storedBill,
    );
  });

  it("reads a monthly budget with no cadence as before", () => {
    const budget = read({
      ...storedBill,
      bill: undefined,
      cadence: undefined,
      periodAmount: undefined,
      monthlyAmount: 60,
    });
    expect([budget.cadence, budget.periodAmount, budget.bill]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("reads twice a month with its second day", () => {
    const cadence = {
      anchorOn: "2027-01-01",
      every: 1,
      secondDay: 15,
      unit: "twiceMonthly",
    };
    expect(read({ ...storedBill, cadence }).cadence).toEqual(cadence);
  });

  it.each([
    ["no period amount", { periodAmount: undefined }],
    ["a cadence beside a monthly amount", { monthlyAmount: 60 }],
    [
      "a cadence in a goal's settings history",
      {
        bill: undefined,
        cadence: undefined,
        periodAmount: undefined,
        refills: undefined,
        targetAmount: 100,
        priorSettings: {
          "2027-03-01": {
            cadence: storedBill.cadence,
            periodAmount: 60,
            priority: 1,
            targetAmount: 100,
          },
        },
      },
    ],
    [
      "a cadence of every 0 weeks",
      { cadence: { ...storedBill.cadence, every: 0 } },
    ],
    ["an unknown unit", { cadence: { ...storedBill.cadence, unit: "day" } }],
    [
      "a Bill with no cadence",
      { cadence: undefined, periodAmount: undefined, monthlyAmount: 60 },
    ],
    [
      "a cadence on a goal",
      { refills: undefined, bill: undefined, targetAmount: 100 },
    ],
  ])("refuses %s", (_, change) => {
    expect(() => read({ ...storedBill, ...change })).toThrow();
  });

  it("keeps a cadence and period amount in its settings history", () => {
    const priorSettings = {
      "2027-03-01": {
        cadence: { anchorOn: "2027-01-01", every: 1, unit: "month" },
        periodAmount: 120,
        priority: 1,
      },
    };
    expect(read({ ...storedBill, priorSettings }).priorSettings).toEqual(
      priorSettings,
    );
  });

  it("refuses to write a Bill paid from both an account and a card", () => {
    const bill = read(storedBill);
    expect(() =>
      budgetLedgerSavingsGoalToFirebase({
        ...bill,
        bill: { ...storedBill.bill, cardId: "card" },
      }),
    ).toThrow();
  });
});
