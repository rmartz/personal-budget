import { describe, expect, it } from "vitest";

import {
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";

const bill = {
  bill: { isFixed: true, nextDueOn: "2027-04-01" },
  cadence: { anchorOn: "2027-01-01", every: 1, unit: "month" },
  name: "Rent",
  periodAmount: 400,
  priority: 1,
  refills: true,
};

const withChange = (change: unknown) => ({
  ...bill,
  paymentChanges: { "2027-02-01": { "2027-01-10": change } },
});

const read = (data: unknown) =>
  firebaseToBudgetLedgerSavingsGoal("rent", "ledger-1", data);

describe("the changes to a Bill's payments (#1404)", () => {
  it.each([
    ["one at its own amount and day", { amount: 70, date: "2027-02-03" }],
    ["one that follows the Bill again", { followsBill: true }],
    [
      "one skipped",
      {
        amount: 70,
        date: "2027-02-01",
        skipped: {
          description: "Rent",
          estimated: true,
          isEdited: true,
          notes: "Paid in advance",
        },
      },
    ],
  ])("reads and writes back %s unchanged", (_, change) => {
    const stored = withChange(change);
    expect(budgetLedgerSavingsGoalToFirebase(read(stored))).toEqual(stored);
  });

  it("reads a Bill without any as before", () => {
    expect(read(bill)).not.toHaveProperty("paymentChanges");
  });

  it("writes none for an empty record", () => {
    const written = budgetLedgerSavingsGoalToFirebase({
      ...read(bill),
      paymentChanges: {},
    });
    expect(written).not.toHaveProperty("paymentChanges");
  });

  it.each([
    ["no day", { amount: 70 }],
    ["no amount", { date: "2027-02-03" }],
    ["a day that isn't one", { amount: 70, date: "soon" }],
  ])("refuses a change with %s", (_, change) => {
    expect(() => read(withChange(change))).toThrow();
  });
});
