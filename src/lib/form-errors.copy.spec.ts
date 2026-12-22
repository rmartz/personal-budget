import { describe, expect, it } from "vitest";

import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

describe("FORM_ERRORS_COPY.requiredField", () => {
  it("names the field that is required", () => {
    expect(FORM_ERRORS_COPY.requiredField({ field: "Total balance" })).toBe(
      "Total balance is required.",
    );
  });
});
