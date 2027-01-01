import { describe, expect, it } from "vitest";

import type { PlacedBillPayment } from "@/lib/reconciliation/counted-bills";
import { makeBillPayment } from "@/lib/reconciliation/fixtures";
import {
  heldByAccount,
  markedPaidByAccount,
  monthBills,
  nearbyHeldById,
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

  describe("with a balance out of date (#1384)", () => {
    const outdated = listed([
      payment("rent", "2027-01-01", {
        amount: 1800,
        isPaid: true,
        isPaidByEntryDay: true,
        heldOnAccountId: "b",
        outdatedAccountId: "b",
      }),
      payment("phone", "2027-01-05", {
        accountId: "b",
        amount: 60,
        isPaid: true,
      }),
    ]);

    it("adds up only what made it so, on its own account", () => {
      expect(markedPaidByAccount(outdated)).toEqual({
        b: { amount: 1800, isBalanceOutdated: true },
      });
    });

    it("holds the cash on that account", () => {
      expect(heldByAccount(outdated)).toEqual({ b: 1800 });
    });
  });

  it("adds up what is held", () => {
    expect(heldByAccount(month)).toEqual({ a: 30 });
  });
});

describe("the Bills just outside the month, by account (#1360)", () => {
  it("adds what the plan holds for each, not its whole amount", () => {
    const own = listed([payment("water", "2027-01-20", { amount: 30 })]);
    const nearby = listed([
      payment("rent", "2027-02-01", { amount: 1800 }),
      payment("gas", "2027-02-02", { accountId: "b", amount: 45 }),
      payment("phone", "2027-02-03", { amount: 60, isPaid: true }),
    ]);
    const held = nearbyHeldById({
      held: [
        { amount: 700, id: "rent_2027-02-01" },
        { amount: 45, id: "gas_2027-02-02" },
      ],
      notCovered: 1100,
    });
    expect(heldByAccount(own, nearby, held)).toEqual({ a: 730, b: 45 });
  });

  it("adds one marked paid to the account that still holds it (#1384)", () => {
    const nearby = listed([
      payment("rent", "2027-02-01", {
        amount: 1800,
        heldOnAccountId: "b",
        isPaid: true,
        outdatedAccountId: "b",
      }),
    ]);
    const held = nearbyHeldById({
      held: [{ amount: 700, id: "rent_2027-02-01" }],
      notCovered: 1100,
    });
    expect(heldByAccount([], nearby, held)).toEqual({ b: 700 });
  });
});
