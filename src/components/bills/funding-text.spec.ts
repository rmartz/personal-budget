import { describe, expect, it } from "vitest";

import { BILL_COST_COPY, BILL_FUNDING_COPY } from "@/components/bills/copy";
import { costText, fundingText } from "@/components/bills/funding-text";

describe("fundingText", () => {
  it.each([
    [0, "$0"],
    [0.49, "$0.49"],
    [0.5, "$1"],
    [100.4, "$100"],
  ])("says %d a month as %s", (amount, text) => {
    expect(fundingText({ amount })).toBe(
      BILL_FUNDING_COPY.aboutMonthly({ amount: text }),
    );
  });

  it("gives a later amount under 50 cents in cents", () => {
    expect(
      fundingText({ amount: 5, thenAmount: 0.25, untilMonth: "2027-03" }),
    ).toBe(
      BILL_FUNDING_COPY.aboutMonthlyUntil({
        amount: "$5",
        month: "March",
        then: "$0.25",
      }),
    );
  });
});

describe("costText", () => {
  const every = (months: number) => ({
    cadence: { anchorOn: "2027-02-01", every: months, unit: "month" } as const,
    periodAmount: 600,
  });
  const next = (amount: number) => ({
    nextPayment: { amount, dueOn: "2027-02-01", estimated: false } as const,
  });

  it.each([
    ["every 6 months", every(6), 600, "$100"],
    ["monthly, with the next payment edited", every(1), 650, "$600"],
  ])("gives the average of one %s", (_name, bill, amount, text) => {
    expect(costText(bill, next(amount))).toBe(
      BILL_COST_COPY.averages({ amount: text }),
    );
  });

  it("is left out for a monthly Bill at its usual amount", () => {
    expect(costText(every(1), next(600))).toBeUndefined();
  });

  it("is left out without a schedule", () => {
    expect(
      costText({ cadence: undefined, periodAmount: undefined }, next(600)),
    ).toBeUndefined();
  });
});
