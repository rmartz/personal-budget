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

const listed = (payments: PlacedBillPayment[], primaryAccountId = "a") =>
  monthBills({ payments, primaryAccountId }, accounts);

describe("monthBills", () => {
  it("groups a Bill's payments, in the place of its first", () => {
    expect(
      listed([
        payment("phone", "2027-01-05"),
        payment("water", "2027-01-10"),
        payment("phone", "2027-01-19"),
      ]).map(({ payments }) => payments.map(({ id }) => id)),
    ).toEqual([["phone_2027-01-05", "phone_2027-01-19"], ["water_2027-01-10"]]);
  });

  it("names the paying account only when it isn't the Primary", () => {
    const placed = [
      payment("rent", "2027-01-01", { accountId: "b" }),
      payment("water", "2027-01-10"),
    ];
    const names = (primaryAccountId: string) =>
      listed(placed, primaryAccountId).map((b) => b.accountName);
    expect(names("a")).toEqual(["Thrift Checking", undefined]);
    expect(names("b")).toEqual([undefined, "Pursue Checking"]);
  });
});
