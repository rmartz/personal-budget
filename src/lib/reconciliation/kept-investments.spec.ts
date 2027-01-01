import { describe, expect, it } from "vitest";

import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import { Posture } from "@/lib/firebase/schema/investments";
import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";
import {
  keptInvestments,
  type KeptInvestmentsInput,
} from "@/lib/reconciliation/kept-investments";

/** A sale of the index Holding, or a buy with `kind`. */
const makeTrade = (
  amount: number,
  date: string,
  overrides: Partial<InvestmentTrade> = {},
): InvestmentTrade =>
  makeInvestmentTrade({
    amount,
    createdAt: new Date(`${date}T18:00:00.000Z`),
    date,
    holdingId: "index",
    id: `trade_${date}`,
    kind: "sell",
    ...overrides,
  });

const makeValue = (value: number, date: string) =>
  makeHoldingValue({
    date,
    holdingId: "index",
    id: `${date}_index`,
    recordedAt: new Date(`${date}T12:00:00.000Z`),
    value,
  });

const makePastMonth = (month: string, value: number, day: string) => ({
  enteredEarly: { index: { enteredAt: `${day}T12:00:00.000Z`, value } },
  month,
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
    expect(kept({ trades: [makeTrade(200, "2027-01-20")] })).toBe(100);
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
        trades: [makeTrade(400, "2027-01-02")],
        values: [makeValue(1400, "2027-01-01")],
      }),
    ).toBe(expected);
  });

  it("keeps a buy made before an expense turned the month to a sale", () => {
    expect(
      kept({
        // $300 bought for a deposit, then a $600 draw: $1,300 for $700.
        trades: [makeTrade(300, "2027-01-01", { kind: "buy" })],
      }),
    ).toBe(600);
  });

  it("keeps money moved to a Holding whose value isn't entered yet", () => {
    expect(
      kept({
        holdingIds: ["index", "bonds"],
        trades: [
          makeTrade(400, "2027-01-05"),
          makeTrade(400, "2027-01-05", { holdingId: "bonds", kind: "buy" }),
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

  it("knows a gain from a balance entered before the month began", () => {
    expect(
      kept({
        pastMonths: [makePastMonth("2027-01", 1400, "2026-12-31")],
        posture: Posture.Conservative,
        trades: [makeTrade(400, "2027-01-02")],
        values: [makeValue(900, "2026-12-01")],
      }),
    ).toBe(300);
  });

  it("drops a sale made without a record once a balance is entered early", () => {
    expect(
      kept({
        month: "2027-03",
        pastMonths: [makePastMonth("2027-02", 700, "2027-01-31")],
        postedThrough: "2027-03-01",
      }),
    ).toBe(0);
  });

  it("drops a sale recorded after the balances but before the month", () => {
    expect(
      kept({
        ledgerMonths: [
          { called: 0, invested: 1000, month: "2027-01" },
          { ...january, month: "2027-02" },
        ],
        month: "2027-03",
        pastMonths: [makePastMonth("2027-02", 1000, "2027-01-30")],
        postedThrough: "2027-03-01",
        trades: [makeTrade(300, "2027-01-30")],
        values: [makeValue(1000, "2027-01-01"), makeValue(800, "2027-03-01")],
      }),
    ).toBe(0);
  });

  it("counts a trade from before early balances as in them", () => {
    expect(
      kept({
        ledgerMonths: [
          { called: 0, invested: 1000, month: "2027-01" },
          { ...january, month: "2027-02" },
        ],
        month: "2027-03",
        pastMonths: [makePastMonth("2027-02", 1000, "2027-01-30")],
        postedThrough: "2027-03-01",
        // Made on the 15th and recorded only after the balances.
        trades: [
          makeTrade(300, "2027-01-15", {
            createdAt: new Date("2027-01-31T12:00:00.000Z"),
          }),
        ],
        values: [makeValue(1300, "2027-01-01")],
      }),
    ).toBe(300);
  });

  it("keeps it when Conservative sells a gain by buying less", () => {
    expect(
      kept({
        // A $200 gain in January, then $300 bought of the $500 called for.
        ledgerMonths: [
          january,
          { called: 500, invested: 1200, month: "2027-02" },
        ],
        month: "2027-03",
        postedThrough: "2027-03-01",
        posture: Posture.Conservative,
        trades: [makeTrade(300, "2027-02-02", { kind: "buy" })],
        values: [makeValue(1200, "2027-01-20")],
      }),
    ).toBe(300);
  });

  it.each([
    [Posture.Conservative, 300],
    [Posture.Balanced, 0],
  ])("goes by the %s posture a month closed under", (posture, expected) => {
    expect(
      kept({
        pastMonths: [{ enteredEarly: {}, month: "2027-01", posture }],
        posture:
          posture === Posture.Balanced
            ? Posture.Conservative
            : Posture.Balanced,
        trades: [makeTrade(400, "2027-01-02")],
        values: [makeValue(1400, "2027-01-01")],
      }),
    ).toBe(expected);
  });

  it("knows a gain Conservative sold after a buy an expense overtook", () => {
    expect(
      kept({
        // $200 bought, a $900 expense, then the $300 gain sold.
        ledgerMonths: [{ called: -400, invested: 600, month: "2027-01" }],
        posture: Posture.Conservative,
        trades: [
          makeTrade(200, "2027-01-02", { kind: "buy" }),
          makeTrade(300, "2027-01-20"),
        ],
        values: [makeValue(1300, "2027-01-01")],
      }),
    ).toBe(600);
  });

  it("counts a buy into a Holding whose value isn't entered yet", () => {
    expect(
      kept({
        holdingIds: ["bonds", "index"],
        trades: [
          makeTrade(300, "2027-01-05", { holdingId: "bonds", kind: "buy" }),
        ],
      }),
    ).toBe(600);
  });

  it("takes a balance entered on the 1st from the value history", () => {
    const value = makeValue(1200, "2027-02-01");
    const recordedAt = new Date("2027-02-01T09:00:00.000Z");
    expect(
      kept({
        ledgerMonths: [{ called: -800, invested: 700, month: "2027-01" }],
        month: "2027-03",
        pastMonths: [
          {
            enteredEarly: {
              index: { enteredAt: recordedAt.toISOString(), value: 1200 },
            },
            month: "2027-02",
          },
        ],
        postedThrough: "2027-03-01",
        posture: Posture.Conservative,
        trades: [
          makeTrade(300, "2027-01-31", {
            createdAt: new Date("2027-02-01T09:05:00.000Z"),
          }),
        ],
        values: [makeValue(1500, "2027-01-01"), { ...value, recordedAt }],
      }),
    ).toBe(500);
  });

  it("drops what a later month recorded as sold", () => {
    expect(
      kept({
        month: "2027-03",
        postedThrough: "2027-03-01",
        trades: [makeTrade(300, "2027-02-05")],
      }),
    ).toBe(0);
  });

  it("keeps nothing of a buy that makes up for one missed before", () => {
    expect(
      kept({
        ledgerMonths: [{ called: 500, invested: 1500, month: "2027-01" }],
        month: "2027-03",
        postedThrough: "2027-03-01",
        trades: [makeTrade(500, "2027-02-02", { kind: "buy" })],
      }),
    ).toBe(0);
  });

  // Nothing says it was sold: the $500 gain from before hides it.
  it("still keeps an unrecorded sale the Holdings' gain covers", () => {
    expect(
      kept({
        month: "2027-03",
        postedThrough: "2027-03-01",
        values: [makeValue(1500, "2027-01-01"), makeValue(1200, "2027-02-01")],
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
