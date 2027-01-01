import { describe, expect, it } from "vitest";

import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import {
  billOn,
  changePayment,
  editBill,
  everyMonths,
  makeBill,
  payBill,
  skipPayment,
} from "@/lib/goal-ledger-funding-tests/bill-fixtures";
import { makeDeposit } from "@/lib/goal-ledger-funding-tests/fixtures";

const FUNDED = [
  makeDeposit("2026-12-02", 1000),
  payBill("2026-12-28", 400),
  makeDeposit("2027-01-04", 1500),
];
// January's and February's payments are both set aside from January 4.
const rent = makeBill({
  cadence: everyMonths("2026-12-28"),
  periodAmount: 400,
});
const CHANGED = "2027-01-15";

const holdsOn = (
  day: CalendarDay,
  bill: BudgetLedgerSavingsGoal,
  transactions = FUNDED,
) => billOn(day, bill, transactions).holds;

describe("a Bill's payment to come at a new amount (#1404)", () => {
  const raised = changePayment(rent, "2027-02-28", CHANGED, {
    amount: 700,
    date: "2027-02-28",
  });

  it("takes nothing already deposited", () => {
    expect(holdsOn("2027-01-31", raised)).toBe(800);
  });

  it("is covered by the next deposit", () => {
    const next = [...FUNDED, makeDeposit("2027-01-20", 1000)];
    expect(holdsOn("2027-01-20", raised, next)).toBe(1100);
  });

  it("gives back what a lower amount no longer needs", () => {
    const less = changePayment(rent, "2027-02-28", CHANGED, {
      amount: 100,
      date: "2027-02-28",
    });
    expect(holdsOn(CHANGED, less)).toBe(500);
  });

  // The issue's case: $200 was kept, and $400 was still to pay.
  it("is kept in full when the Bill is lowered", () => {
    const moved = changePayment(rent, "2027-01-28", "2027-01-10", {
      amount: 400,
      date: "2027-01-30",
    });
    const lowered = editBill(moved, CHANGED, { periodAmount: 100 });
    expect(holdsOn(CHANGED, lowered)).toBe(500);
  });
});

describe("a skipped payment of a Bill (#1404)", () => {
  // What January 4 deposited stays where it went until January 15.
  it("gives back next month's on the day it is skipped", () => {
    const { history } = computeLedgerGoalFunding(
      [skipPayment(rent, "2027-02-28", CHANGED)],
      FUNDED,
    );
    expect(history["bill"]).toEqual([
      { amount: 800, date: "2026-12-02" },
      { amount: 400, date: "2027-01-04" },
      { amount: -400, date: CHANGED },
    ]);
  });

  it("shares what it gives back", () => {
    const skipped = skipPayment(rent, "2027-02-28", CHANGED);
    expect(billOn(CHANGED, skipped, FUNDED).unassigned).toBe(1700);
  });

  it("isn't saved for in its month or the next", () => {
    const skipped = skipPayment(rent, "2027-01-28", CHANGED);
    expect([
      billOn("2027-01-31", skipped, FUNDED).target,
      billOn("2027-02-01", skipped, FUNDED).target,
    ]).toEqual([
      [0, 400],
      [400, 400],
    ]);
  });

  // The next one is a year later, so February's $100 is all it needs so far.
  it("frees what a yearly Bill saved up for it", () => {
    const yearly = makeBill({
      cadence: everyMonths("2027-03-15", 12),
      openingAmount: 900,
      periodAmount: 1200,
    });
    const deposits = [
      makeDeposit("2026-11-30", 900),
      makeDeposit("2026-12-02", 1000),
      makeDeposit("2027-02-02", 1000),
    ];
    const skipped = skipPayment(yearly, "2027-03-15", "2027-02-10");
    expect([
      holdsOn("2027-02-10", yearly, deposits),
      holdsOn("2027-02-10", skipped, deposits),
    ]).toEqual([1200, 100]);
  });

  it("gives back one removed after its day from that day on", () => {
    const { history } = computeLedgerGoalFunding(
      [skipPayment(rent, "2027-01-28", "2027-01-30")],
      FUNDED,
    );
    expect(history["bill"]?.at(-1)).toEqual({
      amount: -400,
      date: "2027-01-30",
    });
  });

  // December's payment, put off with no record of it, was still $400 when the
  // Bill was lowered, so skipping it gives back all of that.
  it("gives back what a late one cost before the Bill was lowered", () => {
    const deposits = [
      makeDeposit("2026-12-02", 1000),
      makeDeposit("2027-01-04", 1500),
    ];
    const lowered = editBill(rent, "2027-01-05", { periodAmount: 100 });
    const skipped = changePayment(lowered, "2026-12-28", "2027-01-10", {
      amount: 400,
      date: "2027-02-10",
      skipped: { description: "Rent" },
    });
    expect([
      holdsOn("2027-01-10", lowered, deposits),
      holdsOn("2027-01-10", skipped, deposits),
    ]).toEqual([600, 200]);
  });

  it("is saved for again once it follows the Bill", () => {
    const back = changePayment(
      skipPayment(rent, "2027-02-28", CHANGED),
      "2027-02-28",
      "2027-01-20",
      { followsBill: true },
    );
    const next = [...FUNDED, makeDeposit("2027-01-21", 1000)];
    expect(holdsOn("2027-01-21", back, next)).toBe(800);
  });
});

describe("a moved payment of a Bill (#1404)", () => {
  const movedTo = (dueOn: CalendarDay, date: CalendarDay) =>
    changePayment(rent, dueOn, CHANGED, { amount: 400, date });

  it("moves no money", () => {
    expect(holdsOn(CHANGED, movedTo("2027-02-28", "2027-01-30"))).toBe(800);
  });

  it("is saved for in the month it is moved up to", () => {
    const moved = movedTo("2027-02-28", "2027-01-30");
    expect(billOn(CHANGED, moved, FUNDED).target).toEqual([800, 0]);
  });

  // Due in March, it goes ahead of a Bill of lower priority from January on.
  it("goes first for the month it is moved up to", () => {
    const createdAt = "2027-01-01";
    const cadence = everyMonths("2027-03-15", 3);
    const quarterly = changePayment(
      makeBill({ cadence, createdAt, periodAmount: 1200 }),
      "2027-03-15",
      CHANGED,
      { amount: 1200, date: "2027-02-26" },
    );
    const other = { ...rent, createdAt, id: "other", priority: 2 };
    const { funded } = computeLedgerGoalFunding(
      [quarterly, other],
      [makeDeposit("2027-01-20", 1600)],
      undefined,
      "2027-01",
    );
    expect(funded).toEqual({ bill: 1200, other: 400 });
  });

  // December's payment cost $100 less, so January needs only $300 more.
  it("still counts what the Bill began the month with", () => {
    const transactions = [
      makeDeposit("2026-12-02", 800),
      payBill("2026-12-28", 300),
    ];
    const moved = movedTo("2027-01-28", "2027-01-30");
    expect(billOn(CHANGED, moved, transactions).target).toEqual([300, 400]);
  });

  it("takes no more from later deposits when moved up", () => {
    const next = [...FUNDED, makeDeposit("2027-01-20", 1000)];
    expect(
      holdsOn("2027-01-20", movedTo("2027-02-28", "2027-01-30"), next),
    ).toBe(800);
  });

  // Its due day isn't one of the new schedule's, so only the change says so.
  it("is saved for when put off after a new schedule began", () => {
    const rescheduled = editBill(rent, "2027-01-29", {
      cadence: everyMonths("2027-02-15"),
    });
    const putOff = changePayment(rescheduled, "2027-01-28", "2027-01-30", {
      amount: 400,
      date: "2027-02-10",
    });
    const next = [...FUNDED, makeDeposit("2027-01-30", 5000)];
    expect(holdsOn("2027-01-30", putOff, next)).toBe(800);
  });

  // January's payment was made early, then put off once the schedule was new.
  it("is saved for ahead though a new schedule has no such day", () => {
    const early = makeBill({
      cadence: everyMonths("2027-01-09"),
      periodAmount: 600,
    });
    const rescheduled = editBill(early, "2026-12-28", {
      cadence: everyMonths("2027-01-31"),
    });
    const putOff = changePayment(rescheduled, "2027-01-09", "2026-12-30", {
      amount: 600,
      date: "2027-01-07",
    });
    const deposits = [makeDeposit("2026-12-30", 9000)];
    expect(holdsOn("2026-12-30", putOff, deposits)).toBe(1200);
  });

  // Raised, the Bill needs less than January's $300 and February's $1,200.
  it("keeps what it has past a raised Bill's need", () => {
    const own = changePayment(
      makeBill({ cadence: everyMonths("2027-01-07"), periodAmount: 400 }),
      "2027-01-07",
      "2026-12-12",
      { amount: 700, date: "2027-01-07" },
    );
    const raised = editBill(own, "2026-12-26", { periodAmount: 1200 });
    const moved = changePayment(raised, "2027-01-07", "2026-12-29", {
      amount: 700,
      date: "2027-01-09",
    });
    const deposits = [
      makeDeposit("2026-12-13", 5000),
      makeDeposit("2026-12-27", 5000),
    ];
    expect(holdsOn("2026-12-29", moved, deposits)).toBe(
      holdsOn("2026-12-28", raised, deposits),
    );
  });

  // Two months after the one it was due in, with both months' own payments.
  it("keeps its money however late it is moved", () => {
    const moved = movedTo("2027-01-28", "2027-03-05");
    const transactions = [
      ...FUNDED,
      makeDeposit("2027-02-02", 5000),
      payBill("2027-02-28", 400),
      makeDeposit("2027-03-02", 5000),
    ];
    expect(holdsOn("2027-03-02", moved, transactions)).toBe(1200);
  });
});
