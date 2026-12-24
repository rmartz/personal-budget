import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_FORM_COPY } from "@/components/goal-purchase/copy";
import { PurchaseAmountField } from "@/components/goal-purchase/PurchaseAmountField";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

afterEach(cleanup);

describe("PurchaseAmountField", () => {
  it("warns under the input when the amount takes cash below zero", () => {
    render(
      <PurchaseAmountField
        date="2026-12-10"
        ledger={makeSpendLedger(100, 0)}
        onChange={vi.fn()}
        value="150"
      />,
    );
    expect(
      screen.getByText(SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$50.00" })),
    ).toBeDefined();
  });

  it("notes what the Ledger's Investments cover past its cash", () => {
    render(
      <PurchaseAmountField
        date="2026-12-10"
        ledger={makeSpendLedger(100, 80)}
        onChange={vi.fn()}
        value="150"
      />,
    );
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.fromInvested({ amount: "$50.00" }),
      ),
    ).toBeDefined();
  });

  it("shows the validation error instead of the note", () => {
    render(
      <PurchaseAmountField
        date="2026-12-10"
        ledger={makeSpendLedger(100, 0)}
        error={GOAL_PURCHASE_FORM_COPY.amountError}
        onChange={vi.fn()}
        value="150"
      />,
    );
    expect(
      screen
        .getByLabelText(GOAL_PURCHASE_FORM_COPY.amountLabel)
        .getAttribute("aria-describedby"),
    ).toContain("purchase-amount-error");
  });
});
