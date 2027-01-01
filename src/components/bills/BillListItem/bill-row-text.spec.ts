import { describe, expect, it } from "vitest";

import { monthlyText } from "@/components/bills/BillListItem/bill-row-text";
import { BILL_FUNDING_COPY } from "@/components/bills/copy";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

const MONTHLY = { anchorOn: "2027-02-01", every: 1, unit: "month" } as const;

function makeBill(
  cadence: FundedBudget["cadence"],
  periodAmount: number,
): FundedBudget {
  return {
    id: "rent",
    ledgerId: "ledger-1",
    name: "Rent",
    priority: 1,
    refills: true,
    cadence,
    periodAmount,
    bill: { isFixed: true, nextDueOn: "2027-02-01" },
    createdAt: "2027-01-01",
    closedPeriods: [],
    purchases: [],
    fundedAmount: 0,
    owedAmount: 0,
  };
}

const textOf = (
  cadence: FundedBudget["cadence"],
  periodAmount: number,
  {
    nextAmount = periodAmount,
    projectedFromAmount = periodAmount,
  }: { nextAmount?: number; projectedFromAmount?: number } = {},
) =>
  monthlyText(
    makeBill(cadence, periodAmount),
    { nextAmount, projectedFromAmount },
    "2027-02",
  );

describe("monthlyText", () => {
  it.each([
    ["in whole dollars", 1800],
    ["with cents, which the line would round up", 15.49],
  ])(
    "is left out for a monthly Bill at its usual amount %s",
    (_name, amount) => {
      expect(textOf(MONTHLY, amount)).toBeUndefined();
    },
  );

  // It makes up what it is missing this month, which the line never names.
  it("is left out when it would be the usual amount alone, though behind", () => {
    expect(
      textOf(MONTHLY, 1800, { projectedFromAmount: -900 }),
    ).toBeUndefined();
  });

  it("names a monthly Bill's later amount", () => {
    expect(textOf({ ...MONTHLY, anchorOn: "2027-04-01" }, 1800)).toBe(
      BILL_FUNDING_COPY.aboutMonthlyUntil({
        amount: "$0",
        month: "April",
        then: "$1,800",
      }),
    );
  });

  it("shows when a monthly Bill collects another amount than its payment", () => {
    expect(textOf(MONTHLY, 1800, { projectedFromAmount: -0.5 })).toBe(
      BILL_FUNDING_COPY.aboutMonthly({ amount: "$1,801" }),
    );
  });

  it.each([
    ["by dollars", 1850, 1800, "$1,800"],
    ["by cents that round to the same dollar", 15.2, 15.49, "$16"],
  ])(
    "shows when a monthly Bill's next payment was changed %s",
    (_name, nextAmount, periodAmount, amount) => {
      expect(textOf(MONTHLY, periodAmount, { nextAmount })).toBe(
        BILL_FUNDING_COPY.aboutMonthly({ amount }),
      );
    },
  );

  it.each([
    ["weekly", { ...MONTHLY, unit: "week" }, 621, "$435"],
    ["every 2 weeks", { ...MONTHLY, every: 2, unit: "week" }, 409, "$218"],
    [
      "twice a month",
      { ...MONTHLY, secondDay: 15, unit: "twiceMonthly" },
      200,
      "$200",
    ],
    ["quarterly", { ...MONTHLY, every: 3 }, 100, "$34"],
    ["yearly", { ...MONTHLY, every: 12 }, 100, "$9"],
  ] as const)("shows for a Bill %s", (_name, cadence, held, amount) => {
    expect(textOf(cadence, 100, { projectedFromAmount: held })).toBe(
      BILL_FUNDING_COPY.aboutMonthly({ amount }),
    );
  });

  it("is left out without a schedule", () => {
    expect(textOf(undefined, 1800)).toBeUndefined();
  });
});
