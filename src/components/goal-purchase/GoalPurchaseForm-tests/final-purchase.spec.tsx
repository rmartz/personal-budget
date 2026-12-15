import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_FORM_COPY as COPY } from "../copy";
import { GoalPurchaseForm } from "../GoalPurchaseForm";

afterEach(cleanup);

function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <GoalPurchaseForm
      ledgerName="Travel"
      defaultAmount={640}
      onSubmit={onSubmit}
    />,
  );
  return onSubmit;
}

describe("GoalPurchaseForm — final purchase", () => {
  it("keeps the goal open by default", async () => {
    const onSubmit = renderForm();
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ isFinalPurchase: false }),
      );
    });
  });

  it("closes the goal when marked as the final purchase", async () => {
    const onSubmit = renderForm();
    fireEvent.click(screen.getByLabelText(COPY.finalPurchaseLabel));
    fireEvent.click(
      screen.getByRole("button", { name: COPY.submitFinalButton }),
    );
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ isFinalPurchase: true }),
      );
    });
  });

  it("explains that the goal stays open", () => {
    renderForm();
    expect(screen.getByText(COPY.partialPurchaseHint)).toBeDefined();
  });

  it("explains that a final purchase closes the goal", () => {
    renderForm();
    fireEvent.click(screen.getByLabelText(COPY.finalPurchaseLabel));
    expect(screen.getByText(COPY.finalPurchaseHint)).toBeDefined();
  });
});

describe("GoalPurchaseForm — default amount", () => {
  it("pre-fills what is left to spend", () => {
    renderForm();
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabel).value,
    ).toBe("640");
  });

  it("leaves the amount empty when nothing is left to spend", () => {
    render(
      <GoalPurchaseForm
        ledgerName="Travel"
        defaultAmount={0}
        onSubmit={vi.fn()}
      />,
    );
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabel).value,
    ).toBe("");
  });
});
