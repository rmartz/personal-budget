import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_FORM_COPY, GOAL_PURCHASE_WARNING_COPY } from "./copy";
import { PurchaseAmountField } from "./PurchaseAmountField";

afterEach(cleanup);

describe("PurchaseAmountField", () => {
  it("warns under the input when the amount is more than the cash", () => {
    render(
      <PurchaseAmountField
        availableCash={100}
        onChange={vi.fn()}
        value="150"
      />,
    );
    expect(
      screen.getByText(GOAL_PURCHASE_WARNING_COPY.message("$100.00")),
    ).toBeDefined();
  });

  it("shows only the validation error when there is one", () => {
    render(
      <PurchaseAmountField
        availableCash={100}
        error={GOAL_PURCHASE_FORM_COPY.amountError}
        onChange={vi.fn()}
        value="150"
      />,
    );
    expect(
      screen.queryByText(GOAL_PURCHASE_WARNING_COPY.message("$100.00")),
    ).toBeNull();
  });
});
