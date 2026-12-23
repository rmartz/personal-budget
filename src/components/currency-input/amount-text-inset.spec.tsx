import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AMOUNT_TEXT_CLASS,
  AMOUNT_TEXT_INSET,
} from "@/components/currency-input/amount-text-inset";
import { CurrencyInput } from "@/components/currency-input/CurrencyInput";

afterEach(cleanup);

const insetClasses = AMOUNT_TEXT_INSET.split(" ");

describe("the amount text inset", () => {
  it("insets a currency input's text by it", () => {
    render(
      <CurrencyInput
        aria-label="Amount"
        amount={undefined}
        className="w-36 text-right"
        onAmountChange={vi.fn()}
      />,
    );
    const classes = screen.getByLabelText("Amount").className.split(" ");
    expect(insetClasses.filter((c) => !classes.includes(c))).toEqual([]);
  });

  it("insets a plain amount by it too", () => {
    const classes = AMOUNT_TEXT_CLASS.split(" ");
    expect(insetClasses.filter((c) => !classes.includes(c))).toEqual([]);
  });
});
