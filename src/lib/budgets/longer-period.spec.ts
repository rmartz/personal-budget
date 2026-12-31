import { describe, expect, it } from "vitest";

import {
  longerPeriodInStep,
  monthlyAmountOf,
} from "@/lib/budgets/longer-period";

describe("monthlyAmountOf (#1392)", () => {
  it.each([
    [1200, 12, 100],
    [1000, 12, 83.34],
    [100, 3, 33.34],
    [300.03, 3, 100.01],
    [0.01, 12, 0.01],
  ] as const)(
    "rounds $%d for %d months up to the cent",
    (amount, months, monthly) => {
      expect(monthlyAmountOf({ amount, months })).toBe(monthly);
    },
  );
});

describe("longerPeriodInStep", () => {
  const longerPeriod = { amount: 1000, months: 12 } as const;

  it("keeps a period its monthly amount comes from", () => {
    expect(longerPeriodInStep({ longerPeriod, monthlyAmount: 83.34 })).toBe(
      longerPeriod,
    );
  });

  it.each([83.33, 400, undefined])(
    "drops it beside a monthly amount of %s",
    (monthlyAmount) => {
      expect(
        longerPeriodInStep({ longerPeriod, monthlyAmount }),
      ).toBeUndefined();
    },
  );
});
