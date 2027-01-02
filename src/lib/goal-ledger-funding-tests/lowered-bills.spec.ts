import { describe, expect, it } from "vitest";

import { type CalendarDay, shiftIsoMonth } from "@/lib/dates";
import {
  billOn,
  editBill,
  everyMonths,
  makeBill,
  payBill,
} from "@/lib/goal-ledger-funding-tests/bill-fixtures";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";
import type { Cadence } from "@/lib/schedule";

const twiceMonthly: Cadence = {
  anchorOn: "2026-10-05",
  every: 1,
  secondDay: 20,
  unit: "twiceMonthly",
};

describe("a Bill lowered during a month (#1376)", () => {
  const deposits = [
    makeDeposit("2026-12-02", 1000),
    makeDeposit("2027-01-04", 1500),
  ];
  const paidDecember = (amount: number) => [payBill("2026-12-20", amount)];

  describe.each([
    ["monthly", everyMonths("2026-12-20"), 400, 240, 480, paidDecember],
    ["quarterly", everyMonths("2027-03-15", 3), 1200, 720, 720, () => []],
    ["yearly", everyMonths("2027-06-20", 12), 1200, 720, 308.58, () => []],
  ])("%s", (_, cadence, from, to, kept, payments) => {
    const lowered = editBill(
      makeBill({ cadence, periodAmount: from }),
      "2027-01-12",
      { periodAmount: to },
    );
    const transactions = [...deposits, ...payments(from)];

    it("keeps only what the new amount needs", () => {
      expect(billOn("2027-01-12", lowered, transactions).holds).toBe(kept);
    });

    it("takes no more from the next deposit", () => {
      const next = [...transactions, makeDeposit("2027-01-13", 5000)];
      expect(billOn("2027-01-13", lowered, next).holds).toBe(kept);
    });

    it("holds what one always at the new amount does", () => {
      const always = makeBill({ cadence, periodAmount: to });
      expect(
        billOn("2027-01-12", always, [...deposits, ...payments(to)]).holds,
      ).toBe(kept);
    });
  });

  it("keeps next month's payment when lowered after paying this one", () => {
    const bill = makeBill({
      cadence: everyMonths("2026-12-20"),
      periodAmount: 400,
    });
    const paid = [
      ...deposits,
      ...paidDecember(400),
      payBill("2027-01-20", 400),
    ];
    const { holds, target } = billOn(
      "2027-01-20",
      editBill(bill, "2027-01-20", { periodAmount: 240 }),
      paid,
    );
    expect({ holds, target }).toEqual({ holds: 240, target: [400, 240] });
  });

  // The $400 it held is past the new cap, but paid that day's $400.
  it("counts that day's payment when lowered on the 1st", () => {
    const bill = makeBill({
      cadence: everyMonths("2027-01-01"),
      openingAmount: 400,
      periodAmount: 400,
    });
    const { target } = billOn(
      "2027-01-01",
      editBill(bill, "2027-01-01", { periodAmount: 100 }),
      [makeDeposit("2026-11-30", 400), payBill("2027-01-01", 400)],
    );
    expect(target).toEqual([0, 100]);
  });

  it("moves nothing when raised", () => {
    const bill = makeBill({
      cadence: everyMonths("2026-12-20"),
      periodAmount: 400,
    });
    const paid = [...deposits, ...paidDecember(400)];
    expect(
      billOn(
        "2027-01-12",
        editBill(bill, "2027-01-12", { periodAmount: 900 }),
        paid,
      ).holds,
    ).toBe(billOn("2027-01-12", bill, paid).holds);
  });
});

describe("a Bill lowered before a late payment (#1376)", () => {
  // Due December 31 and moved to January 4.
  it("keeps the money for a payment moved into this month", () => {
    const bill = makeBill({
      cadence: everyMonths("2026-12-31", 3),
      createdAt: "2026-10-01",
      periodAmount: 1200,
    });
    const lowered = editBill(bill, "2027-01-02", { periodAmount: 1190 });
    const holdsOn = (day: CalendarDay) =>
      billOn(day, lowered, [
        makeDeposit("2026-10-02", 1200),
        makeDeposit("2026-11-02", 1200),
        makeDeposit("2026-12-02", 1200),
        { ...payBill("2026-12-31", 1200), date: "2027-01-04" },
      ]).holds;
    // The $1,200 late, and the $400 collected for January.
    expect([holdsOn("2027-01-02"), holdsOn("2027-01-04")]).toEqual([1600, 400]);
  });

  // Due December 25, and paid on January 15 at $300, not $400.
  it("gives back what a late payment costs less than its Bill", () => {
    const bill = makeBill({
      cadence: everyMonths("2026-12-25"),
      createdAt: "2026-12-01",
      periodAmount: 400,
    });
    const { holds } = billOn("2027-01-15", bill, [
      makeDeposit("2026-12-02", 800),
      { ...payBill("2026-12-25", 300), date: "2027-01-15" },
    ]);
    expect(holds).toBe(400);
  });

  // Due January 10 and moved to January 20.
  it("keeps the old amount of a payment moved within this month", () => {
    const bill = makeBill({
      cadence: everyMonths("2027-01-10"),
      createdAt: "2027-01-01",
      periodAmount: 400,
    });
    const { target } = billOn(
      "2027-01-15",
      editBill(bill, "2027-01-15", { periodAmount: 240 }),
      [
        makeDeposit("2027-01-02", 400),
        { ...payBill("2027-01-10", 400), date: "2027-01-20" },
      ],
    );
    expect(target).toEqual([400, 240]);
  });
});

describe("a Bill lowered the day it was created (#1376)", () => {
  // It opens with $400, which pays the $400 due that day.
  it("collects only for next month once that day's payment is made", () => {
    const bill = makeBill({
      cadence: everyMonths("2026-12-10"),
      createdAt: "2026-12-10",
      openingAmount: 400,
      periodAmount: 400,
    });
    const { holds } = billOn(
      "2026-12-12",
      editBill(bill, "2026-12-10", { periodAmount: 240 }),
      [
        makeDeposit("2026-12-01", 3000),
        payBill("2026-12-10", 400),
        makeDeposit("2026-12-12", 3000),
      ],
    );
    expect(holds).toBe(240);
  });
});

describe("a Bill lowered after its due day moved (#1376)", () => {
  const deposits = Array.from({ length: 25 }, (_, month) =>
    makeDeposit(`${shiftIsoMonth("2025-01", month)}-02`, 1000),
  );
  const paid = [payBill("2025-06-20", 1200), payBill("2026-06-20", 1200)];
  const bill = makeBill({
    cadence: everyMonths("2025-06-20", 12),
    createdAt: "2025-01-01",
    periodAmount: 1200,
  });

  it.each([
    ["never moved", bill],
    [
      "moved five days",
      editBill(bill, "2026-08-10", { cadence: everyMonths("2027-06-25", 12) }),
    ],
  ])("keeps 8 of 12 months at the new amount: %s", (_, before) => {
    expect(
      billOn(
        "2027-01-12",
        editBill(before, "2027-01-12", { periodAmount: 720 }),
        [...deposits, ...paid],
      ).holds,
    ).toBe(480);
  });
});

describe("what a lowered Bill collects next (#1358)", () => {
  it("collects nothing when the money it opened with covers it", () => {
    const bill = makeBill({
      cadence: everyMonths("2027-06-20", 12),
      openingAmount: 500,
      periodAmount: 1200,
    });
    const { facts, holds } = billOn(
      "2026-12-12",
      editBill(bill, "2026-12-10", { periodAmount: 400 }),
      [
        makeDeposit("2026-11-30", 500),
        makeDeposit("2026-12-02", 40),
        makeDeposit("2026-12-12", 9000),
      ],
    );
    expect({ collecting: facts.collectingAmount, holds }).toEqual({
      collecting: 0,
      holds: 400,
    });
  });

  it("collects this month and next at the new amount", () => {
    const bill = makeBill({
      cadence: twiceMonthly,
      createdAt: "2026-11-01",
      periodAmount: 700,
    });
    const { funded, holds } = billOn(
      "2026-12-04",
      editBill(bill, "2026-12-04", { periodAmount: 300 }),
      [
        makeDeposit("2026-11-01", 2800),
        payBill("2026-11-05", 700),
        payBill("2026-11-20", 700),
      ],
    );
    expect(funded.collected).toContainEqual({ amount: 600, month: "2026-12" });
    expect(funded.collected).toContainEqual({ amount: 600, month: "2027-01" });
    expect(holds).toBe(1200);
  });

  it("collects again what it gave back once raised", () => {
    const bill = makeBill({
      cadence: everyMonths("2026-12-20"),
      periodAmount: 400,
    });
    const lowered = editBill(bill, "2026-12-05", { periodAmount: 100 });
    expect(
      billOn(
        "2026-12-12",
        editBill(lowered, "2026-12-10", { periodAmount: 400 }),
        [makeDeposit("2026-12-02", 800), makeDeposit("2026-12-12", 5000)],
      ).holds,
    ).toBe(800);
  });
});

describe("a Bill changed after this month's payment (#1321)", () => {
  // Paid $1,200 on Jan 20 with $1,100 held: January needs the other $100.
  it.each([1500, 600])(
    "still needs only what the payment cost when changed to $%d",
    (periodAmount) => {
      const bill = makeBill({
        cadence: everyMonths("2027-01-20", 12),
        createdAt: "2026-12-31",
        openingAmount: 1100,
        periodAmount: 1200,
      });
      const { target } = billOn(
        "2027-01-26",
        editBill(bill, "2027-01-25", { periodAmount }),
        [makeDeposit("2026-12-30", 1100), payBill("2027-01-20", 1200)],
      );
      expect(target[0]).toBe(100);
    },
  );

  it("counts a payment made and one to come at their own amounts", () => {
    const bill = makeBill({
      cadence: twiceMonthly,
      createdAt: "2026-11-30",
      periodAmount: 800,
    });
    const { target } = billOn(
      "2026-12-10",
      editBill(bill, "2026-12-06", { periodAmount: 100 }),
      [payBill("2026-12-05", 800), makeDeposit("2026-12-10", 5000)],
    );
    expect(target[0]).toBe(900);
  });
});
