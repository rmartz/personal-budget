import { describe, expect, it } from "vitest";

import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  keptInvestments,
  type KeptInvestmentsInput,
} from "@/lib/reconciliation/kept-investments";

const makeSale = (
  amount: number,
  date: string,
  overrides: Partial<InvestmentTrade> = {},
): InvestmentTrade => ({
  amount,
  createdAt: new Date(`${date}T18:00:00.000Z`),
  date,
  holdingId: "index",
  id: `sale_${date}`,
  kind: "sell",
  ...overrides,
});

const makeValue = (value: number, date: string) => ({
  date,
  holdingId: "index",
  id: `${date}_index`,
  recordedAt: new Date(`${date}T12:00:00.000Z`),
  value,
});

/** In January the Ledgers called for a $300 sale of their $1,000 invested. */
const january = { called: -300, invested: 700, month: "2027-01" };

const kept = (overrides: Partial<KeptInvestmentsInput> = {}) =>
  keptInvestments({
    holdingIds: ["index"],
    ledgerMonths: [january],
    month: "2027-02",
    postedThrough: "2027-02-01",
    posture: Posture.Balanced,
    trades: [],
    values: [makeValue(1000, "2027-01-01")],
    ...overrides,
  });

describe("keptInvestments", () => {
  it("keeps what wasn't sold of a sale the Ledgers called for", () => {
    expect(kept()).toBe(300);
  });

  it("drops what is recorded as sold, however late", () => {
    expect(kept({ trades: [makeSale(200, "2027-01-20")] })).toBe(100);
  });

  it("drops the sale itself once the Ledgers no longer call for it", () => {
    expect(
      kept({ ledgerMonths: [{ called: 0, invested: 1000, month: "2027-01" }] }),
    ).toBe(0);
  });

  it("drops what a later buy the user didn't make was filled with", () => {
    expect(
      kept({
        ledgerMonths: [
          january,
          { called: 200, invested: 900, month: "2027-02" },
        ],
        month: "2027-03",
        postedThrough: "2027-03-01",
      }),
    ).toBe(100);
  });

  it("drops a sale made without a record once the next value is entered", () => {
    expect(
      kept({
        month: "2027-04",
        postedThrough: "2027-04-01",
        // Sold in January, then a $300 rise by March.
        values: [
          makeValue(1000, "2027-01-01"),
          makeValue(700, "2027-02-01"),
          makeValue(1000, "2027-03-01"),
        ],
      }),
    ).toBe(0);
  });

  // January's $1,400 of Holdings were $400 ahead of the $1,000 invested.
  it.each([
    [Posture.Conservative, 300],
    [Posture.Balanced, 0],
  ])("counts a sale of a gain under %s as %d kept", (posture, expected) => {
    expect(
      kept({
        posture,
        trades: [makeSale(400, "2027-01-02")],
        values: [makeValue(1400, "2027-01-01")],
      }),
    ).toBe(expected);
  });

  it("keeps a buy made before an expense turned the month to a sale", () => {
    expect(
      kept({
        // $300 bought for a deposit, then a $600 draw: $1,300 for $700.
        trades: [makeSale(300, "2027-01-01", { kind: "buy" })],
      }),
    ).toBe(600);
  });

  it("keeps money moved to a Holding whose value isn't entered yet", () => {
    expect(
      kept({
        holdingIds: ["index", "bonds"],
        trades: [
          makeSale(400, "2027-01-05"),
          makeSale(400, "2027-01-05", { holdingId: "bonds", kind: "buy" }),
        ],
      }),
    ).toBe(300);
  });

  it("isn't limited by a value from before the month", () => {
    expect(
      kept({
        ledgerMonths: [{ ...january, month: "2027-02" }],
        month: "2027-03",
        postedThrough: "2027-03-01",
        // Worth less in January, and back up before February's sale.
        values: [makeValue(700, "2027-01-01")],
      }),
    ).toBe(300);
  });

  it("keeps nothing from the month being planned", () => {
    expect(kept({ month: "2027-01", postedThrough: "2027-01-20" })).toBe(0);
  });

  it("counts a holding deleted since while its values were entered", () => {
    expect(kept({ holdingIds: [] })).toBe(300);
  });

  it("is unchanged by months with no Ledger activity", () => {
    expect(kept({ month: "2027-12", postedThrough: "2027-12-01" })).toBe(300);
  });
});
