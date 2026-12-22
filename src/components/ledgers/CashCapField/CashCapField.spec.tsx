import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { parseCashCap } from "@/components/ledgers/CashCapField/cash-cap-input";
import { CashCapField } from "@/components/ledgers/CashCapField/CashCapField";
import { CASH_CAP_FIELD_COPY } from "@/components/ledgers/CashCapField/CashCapField.copy";

afterEach(cleanup);

describe("CashCapField", () => {
  it("shows its error", () => {
    render(
      <CashCapField
        id="cap"
        raw="0"
        error={CASH_CAP_FIELD_COPY.invalid}
        onRawChange={() => undefined}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      CASH_CAP_FIELD_COPY.invalid,
    );
  });
});

describe("parseCashCap", () => {
  it("reads empty as no cap", () => {
    expect(parseCashCap(" ")).toEqual({ cashCap: undefined });
  });

  it("reads a positive amount", () => {
    expect(parseCashCap("2500")).toEqual({ cashCap: 2500 });
  });

  it("refuses zero", () => {
    expect(parseCashCap("0")).toEqual({ error: CASH_CAP_FIELD_COPY.invalid });
  });
});
