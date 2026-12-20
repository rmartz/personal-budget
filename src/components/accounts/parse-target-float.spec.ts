import { describe, expect, it } from "vitest";

import { parseTargetFloat } from "@/components/accounts/parse-target-float";
import { TARGET_FLOAT_FIELD_COPY } from "@/components/accounts/TargetFloatField/TargetFloatField.copy";

describe("parseTargetFloat", () => {
  it.each([
    ["0", 0],
    [" 2000.50 ", 2000.5],
    [".5", 0.5],
  ])("accepts %j", (text, value) => {
    expect(parseTargetFloat(text)).toEqual({ value });
  });

  it.each(["-5", "-0", "abc", "12abc", "Infinity"])("rejects %j", (text) => {
    expect(parseTargetFloat(text)).toEqual({
      error: TARGET_FLOAT_FIELD_COPY.invalidError,
    });
  });

  it.each(["", "  "])("allows a blank reserve, %j", (text) => {
    expect(parseTargetFloat(text)).toEqual({});
  });
});
