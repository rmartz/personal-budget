import { describe, expect, it } from "vitest";

import type { BillPaidMark } from "@/lib/firebase/schema/reconciliations";
import {
  isBalanceBeforeMark,
  paidBoxMark,
} from "@/lib/reconciliation/bill-paid-marks";

const paidOnTheTenth: BillPaidMark = { paidOn: "2026-12-10" };

describe("isBalanceBeforeMark (#1384)", () => {
  it.each<[string, BillPaidMark | undefined, string | undefined, boolean]>([
    ["a balance from the day before", paidOnTheTenth, "2026-12-09", true],
    ["a balance from the same day", paidOnTheTenth, "2026-12-10", false],
    ["a balance from a later day", paidOnTheTenth, "2026-12-11", false],
    ["no known entry day", paidOnTheTenth, undefined, true],
    ["a mark from before the day was kept", true, "2026-12-01", false],
    ["no mark", undefined, "2026-12-01", false],
    [
      "a payment marked not paid",
      { accountId: "checking", enteredOn: "2026-12-10" },
      "2026-12-01",
      false,
    ],
  ])("%s", (_name, mark, enteredOn, expected) => {
    expect(isBalanceBeforeMark(mark, enteredOn)).toBe(expected);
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
