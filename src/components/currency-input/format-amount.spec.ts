import { describe, expect, it } from "vitest";

import {
  formatAmount,
  hasOwnPrefix,
  plainAmount,
} from "@/components/currency-input/format-amount";

describe("formatAmount", () => {
  it.each([
    ["no amount", undefined, ""],
    ["zero", 0, "0.00"],
    ["a positive amount, with no $", 1250, "1,250.00"],
    ["a negative amount, with its $ after the sign", -1250.5, "−$1,250.50"],
    ["a negative amount that rounds to zero", -0.001, "0.00"],
    ["more than two decimals", 0.125, "0.13"],
  ])("formats %s", (_, amount, text) => {
    expect(formatAmount(amount)).toBe(text);
  });
});

describe("hasOwnPrefix", () => {
  it.each([
    ["−$1.00", true],
    ["-$1.00", true],
    ["-1", false],
    ["−1", false],
    ["1.00", false],
    ["-", false],
    ["", false],
  ])("for %j is %s", (text, expected) => {
    expect(hasOwnPrefix(text)).toBe(expected);
  });
});

describe("plainAmount", () => {
  it.each([
    ["no amount", undefined, ""],
    ["a whole amount", 1250, "1250"],
    ["a negative amount", -1250.5, "-1250.5"],
    ["more than two decimals", 0.125, "0.13"],
  ])("gives %s as typed", (_, amount, text) => {
    expect(plainAmount(amount)).toBe(text);
  });
});
