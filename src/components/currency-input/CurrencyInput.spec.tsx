import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CurrencyInput } from "@/components/currency-input/CurrencyInput";
import { CURRENCY_INPUT_COPY } from "@/components/currency-input/CurrencyInput.copy";

afterEach(cleanup);

describe("CurrencyInput", () => {
  it("shows a $ at the input's left edge", () => {
    render(<CurrencyInput aria-label="Amount" />);
    expect(screen.getByLabelText("Amount").parentElement?.textContent).toBe(
      CURRENCY_INPUT_COPY.prefix,
    );
  });

  it("hides the $ from assistive technology", () => {
    render(<CurrencyInput aria-label="Amount" />);
    expect(
      screen.getByText(CURRENCY_INPUT_COPY.prefix).getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("is a numeric input", () => {
    render(<CurrencyInput aria-label="Amount" />);
    expect(screen.getByLabelText<HTMLInputElement>("Amount").type).toBe(
      "number",
    );
  });

  it("keeps the typed value free of the $", () => {
    render(<CurrencyInput aria-label="Amount" readOnly value="42.5" />);
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe(
      "42.5",
    );
  });
});
