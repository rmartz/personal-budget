import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_FORM_COPY, GOAL_PURCHASE_WARNING_COPY } from "../copy";
import { GoalPurchaseForm } from "../GoalPurchaseForm";

afterEach(cleanup);

function renderForm(ledgerCashBalance: number) {
  render(
    <GoalPurchaseForm
      defaultAmount={4000}
      ledgerCashBalance={ledgerCashBalance}
      ledgerName="Travel"
      startBlank
      onSubmit={vi.fn()}
    />,
  );
}

function enterAmount(amount: string) {
  fireEvent.change(screen.getByLabelText(GOAL_PURCHASE_FORM_COPY.amountLabel), {
    target: { value: amount },
  });
}

describe("GoalPurchaseForm — cash warning", () => {
  it("warns when the purchase is more than the ledger's cash", () => {
    renderForm(1000);
    enterAmount("1200");
    expect(screen.getByText(GOAL_PURCHASE_WARNING_COPY.title)).toBeDefined();
  });

  it("says how much cash the ledger has", () => {
    renderForm(1000);
    enterAmount("1200");
    expect(
      screen.getByText(GOAL_PURCHASE_WARNING_COPY.description("$1,000.00")),
    ).toBeDefined();
  });

  it("stays quiet for a purchase the cash covers, even when the goal needs more", () => {
    renderForm(1000);
    enterAmount("250");
    expect(screen.queryByText(GOAL_PURCHASE_WARNING_COPY.title)).toBeNull();
  });

  it("stays quiet for a purchase of exactly the ledger's cash", () => {
    renderForm(1000);
    enterAmount("1000");
    expect(screen.queryByText(GOAL_PURCHASE_WARNING_COPY.title)).toBeNull();
  });

  it("counts an overspent ledger as having no cash", () => {
    renderForm(-50);
    enterAmount("10");
    expect(
      screen.getByText(GOAL_PURCHASE_WARNING_COPY.description("$0.00")),
    ).toBeDefined();
  });

  it("stays quiet for a zero amount on an overspent ledger", () => {
    renderForm(-50);
    enterAmount("0");
    expect(screen.queryByText(GOAL_PURCHASE_WARNING_COPY.title)).toBeNull();
  });

  it("stays quiet before an amount is entered", () => {
    renderForm(0);
    expect(screen.queryByText(GOAL_PURCHASE_WARNING_COPY.title)).toBeNull();
  });
});
