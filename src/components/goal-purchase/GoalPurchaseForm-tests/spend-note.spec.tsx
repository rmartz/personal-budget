import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_FORM_COPY } from "@/components/goal-purchase/copy";
import { GoalPurchaseForm } from "@/components/goal-purchase/GoalPurchaseForm";
import { SPEND_OUTCOME_NOTE_COPY } from "@/components/spend-outcome/SpendOutcomeNote";
import { makeSpendLedger } from "@/lib/ledgers/spend-outcome-tests/fixtures";

afterEach(cleanup);

function renderForm(ledgerCashBalance: number, ledgerInvestmentBalance = 0) {
  render(
    <GoalPurchaseForm
      defaultAmount={4000}
      ledgerSpend={makeSpendLedger(ledgerCashBalance, ledgerInvestmentBalance)}
      ledgerName="Travel"
      startBlank
      onSubmit={vi.fn()}
    />,
  );
}

function amountInput() {
  return screen.getByLabelText(GOAL_PURCHASE_FORM_COPY.amountLabel);
}

function enterAmount(amount: string) {
  fireEvent.change(amountInput(), { target: { value: amount } });
}

describe("GoalPurchaseForm — spend note", () => {
  it("warns how far below zero a purchase past cash and Investments takes cash", () => {
    renderForm(1000);
    enterAmount("1200");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$200.00" }),
      ),
    ).toBeDefined();
  });

  it("notes, without a warning, what the Investments cover past cash", () => {
    renderForm(1000, 500);
    enterAmount("1200");
    expect(
      screen.getByText(
        SPEND_OUTCOME_NOTE_COPY.fromInvested({ amount: "$200.00" }),
      ),
    ).toBeDefined();
  });

  it("ties the note to the amount input", () => {
    renderForm(1000);
    enterAmount("1200");
    const noteId =
      amountInput().getAttribute("aria-describedby")?.split(" ").at(-1) ?? "";
    expect(document.getElementById(noteId)?.textContent).toBe(
      SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$200.00" }),
    );
  });

  it("stays quiet for a purchase the cash covers, even when the goal needs more", () => {
    renderForm(1000);
    enterAmount("250");
    expect(document.getElementById("purchase-amount-warning")).toBeNull();
  });

  it("stays quiet for a purchase of exactly the ledger's cash", () => {
    renderForm(1000);
    enterAmount("1000");
    expect(document.getElementById("purchase-amount-warning")).toBeNull();
  });

  it("counts an overspent ledger's cash in how far below zero it goes", () => {
    renderForm(-50);
    enterAmount("10");
    expect(
      screen.getByText(SPEND_OUTCOME_NOTE_COPY.belowZero({ amount: "$60.00" })),
    ).toBeDefined();
  });

  it("stays quiet for a zero amount on an overspent ledger", () => {
    renderForm(-50);
    enterAmount("0");
    expect(document.getElementById("purchase-amount-warning")).toBeNull();
  });

  it("stays quiet before an amount is entered", () => {
    renderForm(0);
    expect(document.getElementById("purchase-amount-warning")).toBeNull();
  });
});
