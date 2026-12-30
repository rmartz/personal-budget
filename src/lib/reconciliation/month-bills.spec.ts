import { describe, expect, it } from "vitest";

import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import {
  heldByAccount,
  markedPaidByAccount,
  monthBills,
} from "@/lib/reconciliation/month-bills";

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
    isBalanceOutdated: false,
    isPaid: false,
    isPaidByEntryDay: false,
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

describe("the Bills by account (#1352)", () => {
  const month = listed([
    payment("rent", "2027-01-01", {
      accountId: "b",
      amount: 1800,
      isPaid: true,
    }),
    payment("phone", "2027-01-05", { amount: 60.1, isPaid: true }),
    payment("phone", "2027-01-19", { amount: 60.2, isPaid: true }),
    payment("gas", "2027-01-02", {
      amount: 45,
      isBalanceOutdated: false,
      isPaid: true,
      isPaidByEntryDay: true,
    }),
    payment("water", "2027-01-20", { amount: 30 }),
  ]);

  it("adds up what only a mark counts as paid", () => {
    expect(markedPaidByAccount(month)).toEqual({
      a: { amount: 120.3, isBalanceOutdated: false },
      b: { amount: 1800, isBalanceOutdated: false },
    });
  });

  it("adds one marked since the balance was entered, and holds it (#1384)", () => {
    const outdated = listed([
      payment("rent", "2027-01-01", {
        amount: 1800,
        isBalanceOutdated: true,
        isPaid: true,
        isPaidByEntryDay: true,
      }),
      payment("phone", "2027-01-05", { amount: 60, isPaid: true }),
    ]);
    expect(markedPaidByAccount(outdated)).toEqual({
      a: { amount: 1860, isBalanceOutdated: true },
    });
    expect(heldByAccount(outdated)).toEqual({ a: 1800 });
  });

  it("adds up what is held", () => {
    expect(heldByAccount(month)).toEqual({ a: 30 });
  });
});
