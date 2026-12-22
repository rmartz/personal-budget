import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InvestmentMoveDialog } from "@/components/ledgers/InvestmentMoveDialog";
import { INVESTMENT_MOVE_DIALOG_COPY as COPY } from "@/components/ledgers/InvestmentMoveDialog/InvestmentMoveDialog.copy";
import type {
  InvestmentMoveDirection,
  NewInvestmentMove,
} from "@/lib/ledgers/investment-move";

afterEach(cleanup);

const savedMove: NewInvestmentMove = {
  amount: 400,
  date: "2026-12-10",
  description: "Rebalance",
  direction: "toInvestments",
};

// $700 of cash and $300 invested, with the saved move left out.
const limitFor = (_date: string, direction: InvestmentMoveDirection) =>
  direction === "toCash" ? 300 : 700;

function renderDialog(
  initialMove: NewInvestmentMove = savedMove,
  onSubmit = vi.fn().mockResolvedValue(undefined),
) {
  render(
    <InvestmentMoveDialog
      open={true}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      limitFor={limitFor}
      initialMove={initialMove}
    />,
  );
  return onSubmit;
}

function submit() {
  fireEvent.submit(document.querySelector("form")!);
}

describe("InvestmentMoveDialog — editing a move (#1154)", () => {
  it("is titled for an edit", () => {
    renderDialog();
    expect(screen.getByText(COPY.editTitle)).toBeDefined();
  });

  it("fills in the saved move", () => {
    renderDialog();
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabel).value,
    ).toBe("400.00");
  });

  it("saves the move unchanged when nothing is edited", async () => {
    const onSubmit = renderDialog();
    fireEvent.click(
      screen.getByRole("button", { name: COPY.editSubmitButton }),
    );
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(savedMove);
    });
  });

  it("saves a changed direction and amount", async () => {
    const onSubmit = renderDialog();
    fireEvent.change(screen.getByLabelText(COPY.directionLabel), {
      target: { value: "toCash" },
    });
    fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
      target: { value: "150.00" },
    });
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 150, direction: "toCash" }),
      );
    });
  });

  it("lets a default description follow a changed direction", async () => {
    const onSubmit = renderDialog({
      ...savedMove,
      description: COPY.defaultDescriptionToInvestments,
    });
    fireEvent.change(screen.getByLabelText(COPY.directionLabel), {
      target: { value: "toCash" },
    });
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          description: COPY.defaultDescriptionToCash,
        }),
      );
    });
  });

  it("warns when only the direction changes to more than is available", () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText(COPY.directionLabel), {
      target: { value: "toCash" },
    });
    expect(screen.getByRole("status").textContent).toBe(
      COPY.amountOverAvailableToCash({ available: "$300.00" }),
    );
  });

  it("warns when the edit asks for more than is available", () => {
    renderDialog();
    const amount = screen.getByLabelText(COPY.amountLabel);
    fireEvent.change(amount, { target: { value: "900.00" } });
    fireEvent.blur(amount);
    expect(screen.getByRole("status").textContent).toBe(
      COPY.amountOverAvailableToInvestments({ available: "$700.00" }),
    );
  });

  it("still saves an edit for more than is available", async () => {
    const onSubmit = renderDialog();
    const amount = screen.getByLabelText(COPY.amountLabel);
    fireEvent.change(amount, { target: { value: "900.00" } });
    fireEvent.blur(amount);
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 900 }),
      );
    });
  });

  it("says when the edit couldn't be saved", async () => {
    renderDialog(savedMove, vi.fn().mockRejectedValue(new Error("offline")));
    submit();
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(COPY.editSubmitError);
    });
  });
});
