import { describe, expect, it } from "vitest";

import { cadenceOn, monthNeed, paidDueDays } from "@/lib/budgets/bill-need";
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

const monthly = (firstDue: CalendarDay) =>
  makeBill({
    cadence: everyMonths(firstDue),
    createdAt: "2026-10-01",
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
});
