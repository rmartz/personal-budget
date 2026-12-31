import { describe, expect, it } from "vitest";

import {
  type BudgetLedgerSavingsGoal,
  budgetLedgerSavingsGoalToFirebase,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";

const longerPeriod = { amount: 1000, months: 12 } as const;
const stored = {
  monthlyAmount: 83.34,
  name: "Travel",
  priority: 1,
  refills: true,
} as const;

const read = (data: object): BudgetLedgerSavingsGoal =>
  firebaseToBudgetLedgerSavingsGoal("travel", "ledger-1", data);

const write = (data: Partial<BudgetLedgerSavingsGoal>) =>
  budgetLedgerSavingsGoalToFirebase({
    ...stored,
    closedPeriods: [],
    purchases: [],
    ...data,
  });

describe("a budget's longer period (#1392)", () => {
  it("reads back as written", () => {
    expect(read(write({ longerPeriod })).longerPeriod).toEqual(longerPeriod);
  });

  it("is absent from a budget stored without one", () => {
    expect("longerPeriod" in read(stored)).toBe(false);
  });

  it("isn't written beside a monthly amount it doesn't come to", () => {
    expect("longerPeriod" in write({ longerPeriod, monthlyAmount: 400 })).toBe(
      false,
    );
  });

  // An older version of the app changes the amount and keeps the period.
  it("isn't read beside a monthly amount it doesn't come to", () => {
    expect(
      "longerPeriod" in read({ ...stored, longerPeriod, monthlyAmount: 400 }),
    ).toBe(false);
  });

  it("reads a period the app doesn't offer as a budget by the month", () => {
    expect(
      read({ ...stored, longerPeriod: { amount: 166.68, months: 2 } }),
    ).toEqual(read(stored));
  });
});
