import { describe, expect, it } from "vitest";

import {
  defaultSetAside,
  firstDollarChange,
  fundingHint,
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

  it("collects about $130 a month for $60 every two weeks", () => {
    const hint = fundingHint(twoWeeks, 60, 0, "2027-01");
    expect(Math.round(hint?.amount ?? 0)).toBe(130);
  });
});

describe("firstDollarChange (#1291)", () => {
  const row = (month: string, allowanceCents: number): FundingMonth => ({
    allowanceCents,
    carriedCents: 0,
    heldCents: allowanceCents,
    month,
    needCents: allowanceCents,
  });

  // Section 4a's worked example drifts by a cent: $436.37, then $436.36.
  it("names no change of a cent alone", () => {
    expect(
      firstDollarChange([row("2027-02", 43637), row("2027-06", 43636)]),
    ).toBe(-1);
  });

  it("names a change of a dollar or more", () => {
    expect(
      firstDollarChange([row("2027-02", 43750), row("2027-06", 43482)]),
    ).toBe(1);
  });
});
