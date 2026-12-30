import { describe, expect, it } from "vitest";

import type { BillPaidMark } from "@/lib/firebase/schema/reconciliations";
import {
  accountStillWith,
  outdatedAccountOf,
  paidBoxMark,
} from "@/lib/reconciliation/bill-paid-marks";

const paidOnTheTenth: BillPaidMark = {
  accountId: "checking",
  paidOn: "2026-12-10",
};

describe("accountStillWith (#1384)", () => {
  const notPaid: BillPaidMark = {
    accountId: "checking",
    enteredOn: "2026-12-03",
  };
  const accounts = [{ id: "checking" }];

  it.each<[string, string | undefined, string | undefined]>([
    ["the same day", "2026-12-03", "checking"],
    ["a later day", "2026-12-04", undefined],
    ["no known day", undefined, "checking"],
  ])(
    "is the account marked not paid against, with its balance from %s",
    (_name, checking, expected) => {
      expect(
        accountStillWith(notPaid, { accounts, cashEnteredOn: { checking } }),
      ).toBe(expected);
    },
  );

  it("is none once that account is gone, though its day is still stored", () => {
    expect(
      accountStillWith(notPaid, {
        accounts: [{ id: "thrift" }],
        cashEnteredOn: { checking: "2026-12-03" },
      }),
    ).toBeUndefined();
  });
});

describe("outdatedAccountOf (#1384)", () => {
  const accounts = [{ id: "checking" }, { id: "thrift" }];

  it.each<[string, Record<string, string>, string | undefined]>([
    ["from the day before", { checking: "2026-12-09" }, "checking"],
    ["from the same day", { checking: "2026-12-10" }, undefined],
    ["from a later day", { checking: "2026-12-11" }, undefined],
    ["with no known day", {}, "checking"],
    [
      "older than another account's",
      { checking: "2026-12-01", thrift: "2026-12-10" },
      "checking",
    ],
    [
      "newer than another account's",
      { checking: "2026-12-10", thrift: "2026-12-01" },
      undefined,
    ],
  ])("goes by the balance marked against: %s", (_name, days, expected) => {
    expect(
      outdatedAccountOf(paidOnTheTenth, {
        accounts,
        cashEnteredOn: days,
        namedPayerId: undefined,
      }),
    ).toBe(expected);
  });

  it.each<[string, Record<string, string>, string | undefined]>([
    [
      "both are older",
      { checking: "2026-12-01", thrift: "2026-12-01" },
      "checking",
    ],
    [
      "only Thrift's is older",
      { checking: "2026-12-10", thrift: "2026-12-01" },
      "thrift",
    ],
    [
      "neither is older",
      { checking: "2026-12-10", thrift: "2026-12-10" },
      undefined,
    ],
  ])(
    "needs both balances once the Bill names Thrift: %s",
    (_name, days, expected) => {
      expect(
        outdatedAccountOf(paidOnTheTenth, {
          accounts,
          cashEnteredOn: days,
          namedPayerId: "thrift",
        }),
      ).toBe(expected);
    },
  );

  it("is none once that account is gone", () => {
    expect(
      outdatedAccountOf(paidOnTheTenth, {
        accounts: [{ id: "thrift" }],
        cashEnteredOn: {},
        namedPayerId: undefined,
      }),
    ).toBeUndefined();
  });

  it.each<[string, BillPaidMark | undefined]>([
    ["marked before the day was kept", true],
    ["with no mark", undefined],
    ["marked not paid", { accountId: "checking", enteredOn: "2026-12-10" }],
  ])("is none for a payment %s", (_name, mark) => {
    expect(
      outdatedAccountOf(mark, {
        accounts,
        cashEnteredOn: { checking: "2026-12-01" },
        namedPayerId: "checking",
      }),
    ).toBeUndefined();
  });
});

describe("paidBoxMark (#1384)", () => {
  const change = {
    accountId: "checking",
    cashEnteredOn: { checking: "2026-12-10" },
    isPaid: true,
    isPaidByEntryDay: false,
    stillInAccountId: undefined,
    today: "2026-12-10",
  };

  it("keeps the account and the day a payment is marked paid", () => {
    expect(paidBoxMark(change)).toEqual(paidOnTheTenth);
  });

  it("needs no mark for one its date counts as paid from today's balance", () => {
    expect(paidBoxMark({ ...change, isPaidByEntryDay: true })).toBeUndefined();
  });

  it("keeps the day for one marked not paid that has since cleared", () => {
    expect(
      paidBoxMark({
        ...change,
        cashEnteredOn: { checking: "2026-12-06" },
        isPaidByEntryDay: true,
      }),
    ).toEqual(paidOnTheTenth);
  });

  it("takes the mark away when one its date holds is unchecked", () => {
    expect(
      paidBoxMark({
        ...change,
        isPaid: false,
        stillInAccountId: "checking",
      }),
    ).toBeUndefined();
  });

  it("ties one unchecked to the balance it is still in", () => {
    expect(
      paidBoxMark({ ...change, isPaid: false, isPaidByEntryDay: true }),
    ).toEqual({ accountId: "checking", enteredOn: "2026-12-10" });
  });

  describe("once Thrift pays the Bill", () => {
    const notPaid = { accountId: "checking", enteredOn: "2026-12-03" };
    const paidByThrift = {
      ...change,
      accountId: "thrift",
      isPaidByEntryDay: true,
      stillInAccountId: "checking",
    };

    it.each([
      ["today", "2026-12-10"],
      ["on an earlier day", "2026-12-05"],
    ])(
      "marks it paid against Checking's older balance, with Thrift's entered %s",
      (_name, thrift) => {
        expect(
          paidBoxMark({
            ...paidByThrift,
            cashEnteredOn: { checking: "2026-12-03", thrift },
          }),
        ).toEqual(paidOnTheTenth);
      },
    );

    it("goes by Thrift once Checking's balance is entered again", () => {
      expect(
        paidBoxMark({
          ...paidByThrift,
          cashEnteredOn: { checking: "2026-12-06", thrift: "2026-12-05" },
          stillInAccountId: undefined,
        }),
      ).toEqual({ accountId: "thrift", paidOn: "2026-12-10" });
    });

    it("ties one unchecked to Checking's balance while that is older", () => {
      expect(
        paidBoxMark({
          ...paidByThrift,
          cashEnteredOn: { checking: "2026-12-03", thrift: "2026-12-10" },
          isPaid: false,
        }),
      ).toEqual(notPaid);
    });

    it("keeps it not paid when it is checked and unchecked", () => {
      expect(
        paidBoxMark({
          ...paidByThrift,
          cashEnteredOn: { checking: "2026-12-03", thrift: "2026-12-02" },
          isPaid: false,
          isPaidByEntryDay: false,
        }),
      ).toEqual(notPaid);
    });

    it("ties one unchecked to Thrift when Checking's day isn't known", () => {
      expect(
        paidBoxMark({
          ...paidByThrift,
          cashEnteredOn: { thrift: "2026-12-10" },
          isPaid: false,
        }),
      ).toEqual({ accountId: "thrift", enteredOn: "2026-12-10" });
    });
  });
});
