import { describe, expect, it } from "vitest";

import type { BillPaidMark } from "@/lib/firebase/schema/reconciliations";
import {
  outdatedAccountOf,
  paidBoxMark,
} from "@/lib/reconciliation/bill-paid-marks";

const paidOnTheTenth: BillPaidMark = {
  accountId: "checking",
  paidOn: "2026-12-10",
};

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
    expect(outdatedAccountOf(paidOnTheTenth, accounts, days)).toBe(expected);
  });

  it("is none once that account is gone", () => {
    expect(
      outdatedAccountOf(paidOnTheTenth, [{ id: "thrift" }], {}),
    ).toBeUndefined();
  });

  it.each<[string, BillPaidMark | undefined]>([
    ["marked before the day was kept", true],
    ["with no mark", undefined],
    ["marked not paid", { accountId: "checking", enteredOn: "2026-12-10" }],
  ])("is none for a payment %s", (_name, mark) => {
    expect(
      outdatedAccountOf(mark, accounts, { checking: "2026-12-01" }),
    ).toBeUndefined();
  });
});

describe("paidBoxMark (#1384)", () => {
  const change = {
    accountId: "checking",
    enteredOn: "2026-12-10",
    isPaid: true,
    isPaidByEntryDay: false,
    today: "2026-12-10",
  };

  it("keeps the day a payment is marked paid", () => {
    expect(paidBoxMark(change)).toEqual(paidOnTheTenth);
  });

  it("needs no mark for one its date counts as paid from today's balance", () => {
    expect(paidBoxMark({ ...change, isPaidByEntryDay: true })).toBeUndefined();
  });

  it("keeps the day for one marked not paid that has since cleared", () => {
    expect(
      paidBoxMark({
        ...change,
        enteredOn: "2026-12-06",
        isPaidByEntryDay: true,
      }),
    ).toEqual(paidOnTheTenth);
  });

  it("takes the mark away when one its date holds is unchecked", () => {
    expect(paidBoxMark({ ...change, isPaid: false })).toBeUndefined();
  });

  it("ties one unchecked to the balance it is still in", () => {
    expect(
      paidBoxMark({ ...change, isPaid: false, isPaidByEntryDay: true }),
    ).toEqual({ accountId: "checking", enteredOn: "2026-12-10" });
  });
});
