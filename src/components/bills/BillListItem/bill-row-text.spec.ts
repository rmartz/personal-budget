import { describe, expect, it } from "vitest";

import { BILL_DIALOG_COPY } from "@/components/bills/BillDialog";
import { scheduleText } from "@/components/bills/BillListItem/bill-row-text";
import { BILL_FUNDING_COPY } from "@/components/bills/copy";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";

const REPEATS = BILL_DIALOG_COPY.repeatOptions;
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
  scheduleText(
    makeBill(cadence, periodAmount),
    { nextAmount, projectedFromAmount },
    "2027-02",
  );

describe("scheduleText", () => {
  it.each([
    ["in whole dollars", 1800],
    ["with cents, which the hint would round up", 15.49],
  ])(
    "gives only the repeat of a monthly Bill at its usual amount %s",
    (_name, amount) => {
      expect(textOf(MONTHLY, amount)).toBe(REPEATS.month);
    },
  );

  // It makes up what it is missing this month, which the hint never names.
  it.each([-900, -0.5])(
    "gives only the repeat of a monthly Bill holding %d",
    (projectedFromAmount) => {
      expect(textOf(MONTHLY, 1800, { projectedFromAmount })).toBe(
        REPEATS.month,
      );
    },
  );

  it("names a monthly Bill's later amount", () => {
    expect(textOf({ ...MONTHLY, anchorOn: "2027-04-01" }, 1800)).toBe(
      BILL_FUNDING_COPY.repeatAboutMonthlyUntil({
        amount: "$0",
        month: "April",
        repeat: REPEATS.month,
        then: "$1,800",
      }),
    );
  });

  // Set aside in full for a payment past the hint's 36 months, it collects $0.
  it("gives the amount when a monthly Bill collects another than its payment", () => {
    expect(textOf({ ...MONTHLY, anchorOn: "2031-02-01" }, 1800)).toBe(
      BILL_FUNDING_COPY.repeatAboutMonthly({
        amount: "$0",
        repeat: REPEATS.month,
      }),
    );
  });

  it.each([
    ["by dollars", 1850, 1800, "$1,800"],
    ["by cents that round to the same dollar", 15.2, 15.49, "$16"],
  ])(
    "gives the amount when a monthly Bill's next payment was changed %s",
    (_name, nextAmount, periodAmount, amount) => {
      expect(textOf(MONTHLY, periodAmount, { nextAmount })).toBe(
        BILL_FUNDING_COPY.repeatAboutMonthly({
          amount,
          repeat: REPEATS.month,
        }),
      );
    },
  );

  it.each([
    ["week", { ...MONTHLY, unit: "week" }, 621, "$435"],
    ["twoWeeks", { ...MONTHLY, every: 2, unit: "week" }, 409, "$218"],
    [
      "twiceMonthly",
      { ...MONTHLY, secondDay: 15, unit: "twiceMonthly" },
      200,
      "$200",
    ],
    ["quarter", { ...MONTHLY, every: 3 }, 100, "$34"],
    ["year", { ...MONTHLY, every: 12 }, 100, "$9"],
  ] as const)(
    "gives the amount of a Bill that repeats by %s",
    (repeat, cadence, projectedFromAmount, amount) => {
      expect(textOf(cadence, 100, { projectedFromAmount })).toBe(
        BILL_FUNDING_COPY.repeatAboutMonthly({
          amount,
          repeat: REPEATS[repeat],
        }),
      );
    },
  );

  it("gives the amount alone for a repeat with no name", () => {
    expect(
      textOf({ ...MONTHLY, every: 2 }, 100, { projectedFromAmount: 100 }),
    ).toBe(BILL_FUNDING_COPY.aboutMonthly({ amount: "$50" }));
  });

  it("is left out without a schedule", () => {
    expect(textOf(undefined, 1800)).toBeUndefined();
  });
});
