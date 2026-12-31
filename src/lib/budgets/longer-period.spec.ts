import { describe, expect, it } from "vitest";

import {
  amountOverMonths,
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

describe("amountOverMonths", () => {
  it.each([
    [83.34, 1, 12, 1000.08],
    [1000, 12, 3, 250],
    [100.01, 6, 3, 50.01],
    [1000, 12, 1, 83.34],
  ])("turns $%d for %d months into %d months' worth", (amount, own, to, is) => {
    expect(amountOverMonths({ amount, months: own }, to)).toBe(is);
  });

  it.each([3, 6] as const)(
    "keeps a yearly amount's monthly one over %d months",
    (months) => {
      const amounts = [0.01, 100, 999.99, 1000, 1234.57];
      expect(
        amounts.map((amount) =>
          monthlyAmountOf({
            amount: amountOverMonths({ amount, months: 12 }, months),
            months,
          }),
        ),
      ).toEqual(
        amounts.map((amount) => monthlyAmountOf({ amount, months: 12 })),
      );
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
