import { describe, expect, it } from "vitest";

import type { Cadence } from "@/lib/schedule";
import {
  allowanceCents,
  capCents,
  proratedSetAsideCents,
  steadyMonthlyCents,
} from "@/lib/schedule";

const WEEKLY: Cadence = { anchorOn: "2027-01-01", every: 1, unit: "week" };
const EVERY_TWO_WEEKS: Cadence = {
  anchorOn: "2027-01-01",
  every: 2,
  unit: "week",
};
const TWICE_A_MONTH: Cadence = {
  anchorOn: "2027-01-01",
  every: 1,
  secondDay: 15,
  unit: "twiceMonthly",
};
// Due in March, then every 6 months.
const EVERY_SIX_MONTHS: Cadence = {
  anchorOn: "2027-03-03",
  every: 6,
  unit: "month",
};

describe("steadyMonthlyCents", () => {
  it("is $434.82 for $100 a week (× 20871/4800, rounded up)", () => {
    expect(steadyMonthlyCents(WEEKLY, 10_000)).toBe(43_482);
  });

  it("is $130.45 for $60 every 2 weeks (× 20871/9600, rounded up)", () => {
    expect(steadyMonthlyCents(EVERY_TWO_WEEKS, 6000)).toBe(13_045);
  });

  it("is twice the amount twice a month", () => {
    expect(steadyMonthlyCents(TWICE_A_MONTH, 2550)).toBe(5100);
  });

  it("divides by N every N months, rounding up to the cent", () => {
    expect(steadyMonthlyCents({ ...EVERY_SIX_MONTHS, every: 3 }, 10_000)).toBe(
      3334,
    );
  });
});

describe("the $600 Bill due every 6 months, added in January for March", () => {
  it("defaults Already set aside to $300", () => {
    expect(proratedSetAsideCents(EVERY_SIX_MONTHS, 60_000, "2027-01")).toBe(
      30_000,
    );
  });

  it.each([
    ["2027-01", 30_000],
    ["2027-02", 40_000],
    ["2027-03", 50_000],
  ])("collects $100 in %s holding %i cents", (month, heldCents) => {
    expect(allowanceCents(EVERY_SIX_MONTHS, 60_000, heldCents, month)).toBe(
      10_000,
    );
  });

  it.each([
    ["2027-01", 12_000],
    ["2027-02", 28_000],
    ["2027-03", 44_000],
  ])("collects $160 in %s with only $120 set aside", (month, heldCents) => {
    expect(allowanceCents(EVERY_SIX_MONTHS, 60_000, heldCents, month)).toBe(
      16_000,
    );
  });

  it("collects $100 from April, after the payment", () => {
    expect(allowanceCents(EVERY_SIX_MONTHS, 60_000, 0, "2027-04")).toBe(10_000);
  });
});

describe("allowanceCents", () => {
  it("collects a monthly payment's amount less what is held", () => {
    const monthly: Cadence = {
      anchorOn: "2027-01-01",
      every: 1,
      unit: "month",
    };
    expect(allowanceCents(monthly, 180_000, 50_000, "2027-02")).toBe(180_000);
  });

  it("collects all of a 5-week month that is already due", () => {
    expect(allowanceCents(WEEKLY, 10_000, 0, "2027-01")).toBe(50_000);
  });

  it("collects only the steady amount when it holds more than enough", () => {
    expect(allowanceCents(WEEKLY, 10_000, 60_000, "2027-01")).toBe(43_482);
  });
});

describe("proratedSetAsideCents", () => {
  it("is $0 monthly", () => {
    const monthly: Cadence = {
      anchorOn: "2027-01-10",
      every: 1,
      unit: "month",
    };
    expect(proratedSetAsideCents(monthly, 180_000, "2027-03")).toBe(0);
  });

  it("is $0 twice a month", () => {
    expect(proratedSetAsideCents(TWICE_A_MONTH, 2550, "2027-03")).toBe(0);
  });

  it("is what keeps a weekly record steady at its steady amount", () => {
    const setAside = proratedSetAsideCents(WEEKLY, 10_000, "2028-01");
    expect(allowanceCents(WEEKLY, 10_000, setAside, "2028-01")).toBe(43_482);
  });

  it("never asks more than the steady amount needs", () => {
    const setAside = proratedSetAsideCents(WEEKLY, 10_000, "2028-01");
    expect(allowanceCents(WEEKLY, 10_000, setAside - 1, "2028-01")).toBe(
      43_483,
    );
  });
});

describe("capCents", () => {
  it("is one payment every N months", () => {
    expect(capCents(EVERY_SIX_MONTHS, 60_000)).toBe(60_000);
  });

  it("is two payments twice a month", () => {
    expect(capCents(TWICE_A_MONTH, 2550)).toBe(5100);
  });

  it("is $621 for $100 a week", () => {
    expect(capCents(WEEKLY, 10_000)).toBe(62_100);
  });

  it("is 4.09 periods every 2 weeks, rounded up to the cent", () => {
    expect(capCents(EVERY_TWO_WEEKS, 6001)).toBe(24_545);
  });
});
