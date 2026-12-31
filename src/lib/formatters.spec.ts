import { describe, expect, it } from "vitest";

import {
  formatAmountDigits,
  formatCurrency,
  formatOrdinal,
  formatSignedCurrency,
  formatWholeCurrency,
} from "@/lib/formatters";

describe("formatAmountDigits", () => {
  it("formats an amount with cents and no currency symbol", () => {
    expect(formatAmountDigits(1200.5)).toBe("1,200.50");
  });

  it("writes a negative amount with a true minus sign", () => {
    expect(formatAmountDigits(-1200.5)).toBe("\u22121,200.50");
  });
});

describe("formatCurrency", () => {
  it("formats a whole dollar amount in en-US USD style", () => {
    expect(formatCurrency(1000)).toBe("$1,000.00");
  });

  it("formats a decimal amount correctly", () => {
    expect(formatCurrency(10000.5)).toBe("$10,000.50");
  });

  it("formats zero correctly", () => {
    expect(formatCurrency(0)).toBe("$0.00");
  });

  it("writes a negative amount with a true minus sign", () => {
    expect(formatCurrency(-1500)).toBe("\u2212$1,500.00");
  });
});

describe("formatSignedCurrency", () => {
  it("writes a positive amount with a plus sign", () => {
    expect(formatSignedCurrency(1500)).toBe("+$1,500.00");
  });

  it("writes a negative amount with a true minus sign", () => {
    expect(formatSignedCurrency(-1500)).toBe("\u2212$1,500.00");
  });

  it("writes zero with no sign", () => {
    expect(formatSignedCurrency(0)).toBe("$0.00");
  });
});

describe("formatWholeCurrency", () => {
  it.each([
    ["cost", 108.34, "$109"],
    ["cost", 0.01, "$1"],
    ["cost", 100, "$100"],
    // 1.1 * 100 is 110.00000000000001 as a float.
    ["cost", 1.1 * 100, "$110"],
    ["cost", 0, "$0"],
    ["cost", -12.4, "\u2212$12"],
    ["cost", -0.4, "$0"],
    ["funds", 108.99, "$108"],
    ["funds", 100, "$100"],
    // Float error just short of $99.
    ["funds", 98.99999999999999, "$99"],
    ["funds", -12.4, "\u2212$13"],
  ] as const)("rounds %s of %d to %s", (kind, amount, text) => {
    expect(formatWholeCurrency(amount, kind)).toBe(text);
  });
});

describe("formatOrdinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [22, "22nd"],
    [31, "31st"],
  ])("writes %i as %s", (day, text) => {
    expect(formatOrdinal(day)).toBe(text);
  });
});
