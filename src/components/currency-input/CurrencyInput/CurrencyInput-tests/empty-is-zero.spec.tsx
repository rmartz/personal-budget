import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CurrencyInput,
  type CurrencyInputProps,
} from "@/components/currency-input/CurrencyInput/CurrencyInput";

afterEach(cleanup);

function renderInput(props: Partial<CurrencyInputProps> = {}) {
  render(
    <CurrencyInput
      aria-label="Amount"
      amount={undefined}
      onAmountChange={vi.fn()}
      {...props}
    />,
  );
  return screen.getByLabelText<HTMLInputElement>("Amount");
}

describe("CurrencyInput — an empty amount that counts as 0", () => {
  it("shows an empty amount that counts as 0 with a 0.00 as a placeholder, not a value", () => {
    const input = renderInput({ emptyIsZero: true });
    expect([input.value, input.placeholder]).toEqual(["", "0.00"]);
  });

  it("shows a stored 0 that counts the same as empty as the 0.00 placeholder", () => {
    const input = renderInput({ amount: 0, emptyIsZero: true });
    expect([input.value, input.placeholder]).toEqual(["", "0.00"]);
  });

  it("starts a stored 0 that counts the same as empty blank while focused", () => {
    const input = renderInput({ amount: 0, emptyIsZero: true });
    fireEvent.focus(input);
    expect(input.value).toBe("");
  });

  it("enters a typed amount in place of a stored 0 that counts the same as empty", () => {
    const onAmountChange = vi.fn();
    const input = renderInput({ amount: 0, emptyIsZero: true, onAmountChange });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "500" } });
    expect(onAmountChange).toHaveBeenLastCalledWith(500);
  });

  it("shows a stored amount that rounds to 0 as the 0.00 placeholder when empty counts as 0", () => {
    expect(renderInput({ amount: -0.004, emptyIsZero: true }).value).toBe("");
  });

  it("leaves a stored 0 that counts the same as empty blank when the down arrow can't go below 0", () => {
    const input = renderInput({
      amount: 0,
      emptyIsZero: true,
      nonNegative: true,
    });
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.value).toBe("");
  });

  it("blanks the text being edited when the amount becomes 0 elsewhere and empty counts as 0", () => {
    const props = {
      "aria-label": "Amount",
      emptyIsZero: true,
      onAmountChange: vi.fn(),
    };
    const { rerender } = render(<CurrencyInput {...props} amount={500} />);
    const input = screen.getByLabelText<HTMLInputElement>("Amount");
    fireEvent.focus(input);
    rerender(<CurrencyInput {...props} amount={0} />);
    expect(input.value).toBe("");
  });
});
