import { describe, expect, it } from "vitest";

import {
  defaultSetAside,
  fundingHint,
  monthlyCost,
  settledFrom,
} from "@/lib/bills/bill-funding";
import type { Cadence, FundingMonth } from "@/lib/schedule";

// Design section 1a's example: $600 every 6 months, due in March, added in
// January: 3 months left, counting March.
const halfYear: Cadence = { anchorOn: "2027-03-03", every: 6, unit: "month" };
// First due a month after it is added, so January needs no payment.
const twoWeeks: Cadence = { anchorOn: "2027-02-05", every: 2, unit: "week" };

describe("defaultSetAside (#1291, section 1a)", () => {
  it("is the prorated amount when the free money covers it", () => {
    expect(defaultSetAside(halfYear, 600, "2027-01", 1000)).toBe(300);
  });

  it("is capped at the Ledger's free money", () => {
    expect(defaultSetAside(halfYear, 600, "2027-01", 120)).toBe(120);
  });

  it("is never below $0", () => {
    expect(defaultSetAside(halfYear, 600, "2027-01", -50)).toBe(0);
  });

  it("is $0 for a monthly Bill", () => {
    const monthly: Cadence = {
      anchorOn: "2027-01-15",
      every: 1,
      unit: "month",
    };
    expect(defaultSetAside(monthly, 80, "2027-01", 1000)).toBe(0);
  });
});

describe("fundingHint (#1291, section 4a)", () => {
  it("collects the steady $100 a month with $300 set aside", () => {
    expect(fundingHint(halfYear, 600, 300, "2027-01")).toEqual({
      amount: 100,
    });
  });

  it("spreads a shortfall until the due month, then returns to $100", () => {
    expect(fundingHint(halfYear, 600, 120, "2027-01")).toEqual({
      amount: 160,
      thenAmount: 100,
      untilMonth: "2027-03",
    });
  });

  it("collects $130.45 a month for $60 every two weeks", () => {
    expect(fundingHint(twoWeeks, 60, 0, "2027-01")).toEqual({
      amount: 130.45,
    });
  });

  // $600 every 6 months due in June, $200 set aside in December: $100 a
  // month to March, $0 to June, then $100 again.
  it("names no dip around a payment", () => {
    const june: Cadence = { anchorOn: "2027-06-29", every: 6, unit: "month" };
    expect(fundingHint(june, 600, 200, "2026-12")).toEqual({ amount: 100 });
  });

  // $60 every 2 weeks from Jan 5, in December: $130, $115, $120, $120,
  // then $130.45 for good.
  it("names no change that doesn't last", () => {
    const jan5: Cadence = { anchorOn: "2027-01-05", every: 2, unit: "week" };
    expect(fundingHint(jan5, 60, 0, "2026-12")).toEqual({
      amount: 130.45,
    });
  });
});

describe("fundingHint over months at another amount (#1291)", () => {
  // Section 4a's $100 weekly Bill from Jan 1, held $0: $500 in January,
  // about $436.37 to December, then at most $435.14.
  it("names no month as until when only this month is at its amount", () => {
    const weekly: Cadence = { anchorOn: "2027-01-01", every: 1, unit: "week" };
    expect(fundingHint(weekly, 100, 0, "2027-01")).toEqual({
      amount: 435.14,
    });
  });

  // $600 every 6 months due in March, $550 set aside in January: $50, then
  // $0 to March, then $100 for good.
  it("names the lasting amount alone", () => {
    expect(fundingHint(halfYear, 600, 550, "2027-01")).toEqual({
      amount: 100,
    });
  });
});

describe("fundingHint where the steady amount drifts by cents (#1349)", () => {
  // $24.99 a year due in March, held $0 in January: $8.33 to March, then
  // $2.09 a month, but $2.00 in the month of each payment.
  it("still names the end of a catch-up", () => {
    const yearly: Cadence = {
      anchorOn: "2027-03-03",
      every: 12,
      unit: "month",
    };
    expect(fundingHint(yearly, 24.99, 0, "2027-01")).toEqual({
      amount: 8.33,
      thenAmount: 2.09,
      untilMonth: "2027-03",
    });
  });

  // $100 every 5 weeks: at most $88.10 for six months, then at most $87.50.
  it("gives one amount, the higher, for a later one under $1 less", () => {
    const fiveWeeks: Cadence = {
      anchorOn: "2027-01-05",
      every: 5,
      unit: "week",
    };
    expect(fundingHint(fiveWeeks, 100, 71.43, "2027-01")).toEqual({
      amount: 88.1,
    });
  });

  // $100 a week with its default set aside: $434.82 in 2027, then $435.05.
  it("gives an on-track weekly Bill one amount, the higher", () => {
    const weekly: Cadence = { anchorOn: "2027-01-01", every: 1, unit: "week" };
    const held = defaultSetAside(weekly, 100, "2027-01", 1000);
    expect(fundingHint(weekly, 100, held, "2027-01")).toEqual({
      amount: 435.05,
    });
  });
});

describe("settledFrom (#1291)", () => {
  const row = (month: string, allowanceCents: number): FundingMonth => ({
    allowanceCents,
    carriedCents: 0,
    heldCents: allowanceCents,
    month,
    needCents: allowanceCents,
  });
  const months = (first: number[], rest: number, count: number) => [
    ...first.map((cents, i) => row(`m${String(i)}`, cents)),
    ...Array.from({ length: count }, (_, i) => row(`r${String(i)}`, rest)),
  ];

  // Section 4a's worked example drifts by a cent: $436.37, then $436.36.
  it("names no change of a cent alone", () => {
    expect(settledFrom(months([43637], 43636, 12))).toBe(0);
  });

  it("names no change of under a dollar", () => {
    expect(settledFrom(months([10099], 10000, 12))).toBe(0);
  });

  it("names a change of a dollar", () => {
    expect(settledFrom(months([10100], 10000, 12))).toBe(1);
  });

  it("is where the lasting amount starts", () => {
    expect(settledFrom(months([16000, 16000], 10000, 12))).toBe(2);
  });

  it("is -1 when the last amount doesn't hold for a year", () => {
    expect(settledFrom(months([16000], 10000, 11))).toBe(-1);
  });
});

describe("monthlyCost (#1349)", () => {
  const anchorOn = "2027-03-03";
  it.each([
    ["monthly", { anchorOn, every: 1, unit: "month" }, 600],
    ["every 6 months", { anchorOn, every: 6, unit: "month" }, 100],
    ["yearly", { anchorOn, every: 12, unit: "month" }, 50],
    [
      "twice a month",
      { anchorOn, every: 1, secondDay: 18, unit: "twiceMonthly" },
      1200,
    ],
    ["every 2 weeks", { anchorOn, every: 2, unit: "week" }, 1304.44],
  ] as const)("spreads a $600 payment %s", (_name, cadence, cost) => {
    expect(monthlyCost(cadence, 600)).toBe(cost);
  });
});
