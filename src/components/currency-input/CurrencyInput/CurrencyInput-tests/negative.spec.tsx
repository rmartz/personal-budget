import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CurrencyInput,
  type CurrencyInputProps,
} from "@/components/currency-input/CurrencyInput/CurrencyInput";
import { CURRENCY_INPUT_COPY } from "@/components/currency-input/CurrencyInput/CurrencyInput.copy";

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

describe("CurrencyInput — negative amounts", () => {
  it("asks for a decimal keypad when the amount can't be negative", () => {
    expect(renderInput({ nonNegative: true }).inputMode).toBe("decimal");
  });

  it("asks for the full keyboard, which has a minus key, when the amount can be negative", () => {
    expect(renderInput().inputMode).toBe("text");
  });

  it("shows a tiny negative amount as 0.00, not -0.00", () => {
    expect(renderInput({ amount: -0.004 }).value).toBe("0.00");
  });

  it("lets a copied figure with a true minus sign paste over the amount", () => {
    const input = renderInput({ amount: 115 });
    fireEvent.focus(input);
    input.setSelectionRange(0, input.value.length);
    const allowed = fireEvent.paste(input, {
      clipboardData: { getData: () => "\u2212$720.00" },
    });
    expect(allowed).toBe(true);
  });

  it("reads a true minus sign in the text as negative", () => {
    const onAmountChange = vi.fn();
    const input = renderInput({ amount: 115, onAmountChange });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "\u2212$720.00" } });
    expect(onAmountChange).toHaveBeenCalledWith(-720);
  });

  it("cancels a true minus sign pasted where the amount can't be negative", () => {
    const input = renderInput({ amount: 115, nonNegative: true });
    fireEvent.focus(input);
    input.setSelectionRange(0, input.value.length);
    const allowed = fireEvent.paste(input, {
      clipboardData: { getData: () => "\u2212$720.00" },
    });
    expect(allowed).toBe(false);
  });

  it("refuses a minus sign when the amount can't be negative", () => {
    const onAmountChange = vi.fn();
    const input = renderInput({ amount: 5, nonNegative: true, onAmountChange });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "-5" } });
    expect(onAmountChange).not.toHaveBeenCalled();
  });

  it("shows a negative amount with its sign before the $ away from focus", () => {
    expect(renderInput({ amount: -1250 }).value).toBe("\u2212$1,250.00");
  });

  it("hides the fixed $ while a negative amount shows its own", () => {
    renderInput({ amount: -1250 });
    expect(screen.queryByText(CURRENCY_INPUT_COPY.prefix)).toBeNull();
  });

  it("shows the fixed $ again while a negative amount is edited", () => {
    fireEvent.focus(renderInput({ amount: -1250 }));
    expect(screen.queryByText(CURRENCY_INPUT_COPY.prefix)).not.toBeNull();
  });

  it("shows a negative placeholder with its sign before its own $", () => {
    const input = renderInput({ placeholderAmount: -50 });
    expect([
      input.placeholder,
      screen.queryByText(CURRENCY_INPUT_COPY.prefix),
    ]).toEqual(["\u2212$50.00", null]);
  });

  it("keeps the whole of a negative amount selected on focus", () => {
    const input = renderInput({ amount: -1250 });
    input.setSelectionRange(0, input.value.length);
    fireEvent.focus(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 5]);
  });

  it("edits a negative amount with a plain hyphen while focused", () => {
    const input = renderInput({ amount: -1250 });
    fireEvent.focus(input);
    expect(input.value).toBe("-1250");
  });
});
