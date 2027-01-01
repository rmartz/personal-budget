import { describe, expect, it } from "vitest";

import { monthNeed } from "@/lib/budgets/bill-need";
import { paidDueDays } from "@/lib/budgets/bill-payments";
import { cadenceOn } from "@/lib/budgets/bill-schedule";
import { fundingTier } from "@/lib/budgets/cadence-allowance";
import type { CalendarDay } from "@/lib/dates";
import {
  editBill,
  everyMonths,
  makeBill,
  payBill,
} from "@/lib/goal-ledger-funding-tests/bill-fixtures";

/** What December needs on Dec 28, from the payments made. */
function december(
  bill: ReturnType<typeof makeBill>,
  payments: ReturnType<typeof payBill>[],
  today: CalendarDay = "2026-12-28",
) {
  const inForce = cadenceOn(bill, today);
  if (inForce === undefined) throw new Error("The Bill has no cadence");
  const { cents, count } = monthNeed(
    bill,
    inForce,
    paidDueDays(payments).get("bill") ?? [],
    today,
  );
  return { count, dollars: cents / 100 };
}

const monthly = (firstDue: CalendarDay, createdAt = "2026-12-01") =>
  makeBill({
    cadence: everyMonths(firstDue),
    createdAt,
    periodAmount: 100,
  });

describe("monthNeed (#1321)", () => {
  it("counts a payment to come at the amount in force", () => {
    expect(december(monthly("2026-10-25"), [], "2026-12-20")).toEqual({
      count: 1,
      dollars: 100,
    });
  });

  it("counts a payment made at its own amount", () => {
    const raised = editBill(monthly("2026-10-05"), "2026-12-10", {
      periodAmount: 250,
    });
    expect(december(raised, [payBill("2026-12-05", 100)]).dollars).toBe(100);
  });

  it("counts a due day with no payment, so it never needs too little", () => {
    expect(december(monthly("2026-10-05"), []).dollars).toBe(100);
  });

  it("leaves out a due day before the Bill was created", () => {
    const bill = { ...monthly("2026-10-05"), createdAt: "2026-12-10" };
    expect(december(bill, [])).toEqual({ count: 0, dollars: 0 });
  });

  it("counts a payment made this month for a due day last month", () => {
    const late = { ...payBill("2026-11-25", 100), date: "2026-12-02" };
    expect(december(monthly("2026-10-25"), [late]).dollars).toBe(200);
  });

  it("leaves out a due day already paid last month", () => {
    const early = { ...payBill("2026-12-05", 100), date: "2026-11-30" };
    expect(december(monthly("2026-10-05"), [early]).dollars).toBe(0);
  });
});

describe("monthNeed of a payment not made by its due day (#1376)", () => {
  // Due the 25th, November's not paid by December.
  const late = monthly("2026-10-25", "2026-11-01");

  it("counts last month's with this month's", () => {
    expect(december(late, [])).toEqual({ count: 2, dollars: 200 });
  });

  it("counts last month's at the amount it had", () => {
    const lowered = editBill(late, "2026-12-02", { periodAmount: 60 });
    expect(december(lowered, []).dollars).toBe(160);
  });

  it("counts this month's at the amount it had", () => {
    const lowered = editBill(monthly("2026-10-05"), "2026-12-10", {
      periodAmount: 60,
    });
    expect(december(lowered, []).dollars).toBe(100);
  });

  it("counts one at the amount corrected the day it was created", () => {
    const typedWrong = makeBill({
      cadence: everyMonths("2026-12-10"),
      createdAt: "2026-12-10",
      periodAmount: 4000,
    });
    const corrected = editBill(typedWrong, "2026-12-10", { periodAmount: 400 });
    expect(december(corrected, []).dollars).toBe(400);
  });

  it("leaves out one two months old", () => {
    expect(december(late, [], "2027-01-10").dollars).toBe(200);
  });
});

describe("monthNeed of a Bill rescheduled during the month (#1291)", () => {
  const moved = (from: CalendarDay, on: CalendarDay, to: CalendarDay) =>
    editBill(monthly(from), on, { cadence: everyMonths(to) });

  it("needs nothing when moved to a day already gone", () => {
    expect(
      december(moved("2026-10-25", "2026-12-20", "2026-11-05"), []),
    ).toEqual({ count: 0, dollars: 0 });
  });

  it("needs both when moved to a later day after paying", () => {
    const bill = moved("2026-10-05", "2026-12-10", "2026-10-25");
    expect(december(bill, [payBill("2026-12-05", 100)]).dollars).toBe(200);
  });

  it("needs only the payment made when both days are gone", () => {
    const bill = moved("2026-10-05", "2026-12-10", "2026-10-03");
    expect(december(bill, [payBill("2026-12-05", 100)]).dollars).toBe(100);
  });

  it("counts a day both schedules share once", () => {
    const bill = moved("2026-10-20", "2026-12-20", "2026-11-20");
    expect(december(bill, [payBill("2026-12-20", 100)]).dollars).toBe(100);
  });

  it("counts every payment of two moves in one month", () => {
    const twice = editBill(
      moved("2026-10-05", "2026-12-10", "2026-10-25"),
      "2026-12-26",
      { cadence: everyMonths("2026-10-28") },
    );
    expect(
      december(twice, [payBill("2026-12-05", 100), payBill("2026-12-25", 100)])
        .dollars,
    ).toBe(300);
  });

  it("needs nothing for the new day when moved on the old due day", () => {
    const bill = moved("2026-10-20", "2026-12-20", "2026-11-05");
    expect(december(bill, [payBill("2026-12-20", 100)]).dollars).toBe(100);
  });

  it("counts a payment edited to $75 before a move at $75", () => {
    const bill = moved("2026-10-05", "2026-12-10", "2026-10-25");
    expect(december(bill, [payBill("2026-12-05", 75)]).dollars).toBe(175);
  });

  it("counts a day both schedules share at the payment's amount", () => {
    const bill = editBill(monthly("2026-10-20"), "2026-12-20", {
      cadence: { anchorOn: "2026-12-20", every: 2, unit: "week" },
      periodAmount: 50,
    });
    expect(december(bill, [payBill("2026-12-20", 100)]).dollars).toBe(100);
  });

  // Moved to the 10th, whose payment is written, then to the 25th.
  it("counts every payment of two moves on one day", () => {
    const twice = editBill(
      moved("2026-10-05", "2026-12-10", "2026-10-10"),
      "2026-12-10",
      { cadence: everyMonths("2026-10-25"), periodAmount: 90 },
    );
    expect(
      december(twice, [payBill("2026-12-05", 60), payBill("2026-12-10", 75)])
        .dollars,
    ).toBe(225);
  });

  it("follows only the new schedule the month after", () => {
    const bill = moved("2026-10-25", "2026-12-20", "2026-11-05");
    expect(december(bill, [], "2027-01-10")).toEqual({
      count: 1,
      dollars: 100,
    });
  });
});

describe("fundingTier of a Bill rescheduled during the month (#1291)", () => {
  const bill = editBill(monthly("2026-10-05"), "2026-12-10", {
    cadence: everyMonths("2026-10-03"),
  });

  it("ranks it as due once it has paid this month", () => {
    const paid = paidDueDays([payBill("2026-12-05", 100)]).get("bill") ?? [];
    expect(fundingTier(bill, "2026-12-28", "now", paid)).toBe(0);
  });

  it("ranks it after Budgets when nothing is due this month", () => {
    expect(fundingTier(bill, "2026-12-28", "now", [])).toBe(2);
  });
});
