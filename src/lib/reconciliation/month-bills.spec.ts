import { describe, expect, it } from "vitest";

import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import { monthBills } from "@/lib/reconciliation/month-bills";

const accounts = [
  { id: "a", name: "Pursue Checking" },
  { id: "b", name: "Thrift Checking" },
];

function payment(
  name: string,
  date: string,
  overrides: Partial<PlacedBillPayment> = {},
): PlacedBillPayment {
  return {
    ...makeBillPayment({ billId: name, date, id: `${name}_${date}`, name }),
    accountId: "a",
    ...overrides,
  };
}

function january(placed: PlacedBillPayment[], primaryAccountId = "a") {
  return monthBills(
    { payments: [], placed, primaryAccountId },
    accounts,
    "2027-01",
  );
}

const ids = (bills: { payments: { id: string }[] }[]) =>
  bills.map(({ payments }) => payments.map(({ id }) => id));

describe("monthBills", () => {
  it("lists the month from its 1st through its last day", () => {
    const { bills, earlier, upcoming } = january([
      payment("dec", "2026-12-31"),
      payment("first", "2027-01-01"),
      payment("last", "2027-01-31"),
      payment("feb", "2027-02-01"),
    ]);
    expect(ids(bills)).toEqual([["first_2027-01-01"], ["last_2027-01-31"]]);
    expect(ids(earlier)).toEqual([["dec_2026-12-31"]]);
    expect(ids(upcoming)).toEqual([["feb_2027-02-01"]]);
  });

  it("lists the month's payments it didn't count, but no other month's", () => {
    const { bills, earlier, upcoming } = january([
      payment("dec", "2026-12-10", { uncounted: "inBalance" }),
      payment("rent", "2027-01-01", { uncounted: "inBalance" }),
      payment("feb", "2027-02-20", { uncounted: "notCovered" }),
    ]);
    expect(ids(bills)).toEqual([["rent_2027-01-01"]]);
    expect(earlier).toEqual([]);
    expect(upcoming).toEqual([]);
  });

  it("groups a Bill's payments, in the place of its first", () => {
    expect(
      ids(
        january([
          payment("phone", "2027-01-05"),
          payment("water", "2027-01-10"),
          payment("phone", "2027-01-19"),
        ]).bills,
      ),
    ).toEqual([["phone_2027-01-05", "phone_2027-01-19"], ["water_2027-01-10"]]);
  });

  it("names the paying account only when it isn't the Primary", () => {
    const placed = [
      payment("rent", "2027-01-01", { accountId: "b" }),
      payment("water", "2027-01-10"),
    ];
    const names = (primaryAccountId: string) =>
      january(placed, primaryAccountId).bills.map((b) => b.accountName);
    expect(names("a")).toEqual(["Thrift Checking", undefined]);
    expect(names("b")).toEqual([undefined, "Pursue Checking"]);
  });
});
