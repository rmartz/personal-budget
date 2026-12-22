import { describe, expect, it } from "vitest";

import {
  amountFromText,
  textFromAmount,
} from "@/components/currency-input/amount-text";

describe("amountFromText", () => {
  it("reads blank text as no amount", () => {
    expect(amountFromText("  ")).toBeUndefined();
  });

  it("reads a number's text as that amount", () => {
    expect(amountFromText("1250.75")).toBe(1250.75);
  });

  it("reads text that isn't a number as no amount", () => {
    expect(amountFromText("abc")).toBeUndefined();
  });
});

describe("textFromAmount", () => {
  it("writes no amount as blank text", () => {
    expect(textFromAmount(undefined)).toBe("");
  });

  it("writes an amount as its plain number", () => {
    expect(textFromAmount(1250.5)).toBe("1250.5");
  });
});
