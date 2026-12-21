import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOAL_PURCHASE_FORM_COPY as COPY } from "@/components/goal-purchase/copy";
import { GoalPurchaseForm } from "@/components/goal-purchase/GoalPurchaseForm";

afterEach(cleanup);

function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <GoalPurchaseForm
      ledgerCashBalance={10000}
      ledgerName="Travel"
      defaultAmount={640}
      initial={{
        amount: 640,
        date: "2026-12-01",
        description: "Flights",
        notes: "",
      }}
      onSubmit={onSubmit}
    />,
  );
  return onSubmit;
}

describe("GoalPurchaseForm — closing the goal", () => {
  it("records a purchase that leaves the goal open", async () => {
    const onSubmit = renderForm();
    fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 640 }),
        false,
      );
    });
  });

  it("records a purchase that closes the goal", async () => {
    const onSubmit = renderForm();
    fireEvent.click(
      screen.getByRole("button", { name: COPY.submitClosingButton }),
    );
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 640 }),
        true,
      );
    });
  });

  it("only records when the form is submitted with Enter", async () => {
    const onSubmit = renderForm();
    const form = screen
      .getByRole("button", { name: COPY.submitButton })
      .closest("form");
    if (form === null) throw new Error("no form");
    fireEvent.submit(form);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false);
    });
  });
});
