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
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

// $1,000 of cash and $500 invested, whatever the date.
const limitFor = (_date: string, direction: string) =>
  direction === "toCash" ? 500 : 1000;

function renderDialog(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <InvestmentMoveDialog
      open={true}
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      limitFor={limitFor}
    />,
  );
  return onSubmit;
}

function enterAmount(value: string) {
  fireEvent.change(screen.getByLabelText(COPY.amountLabel), {
    target: { value },
  });
}

function submit() {
  fireEvent.submit(document.querySelector("form")!);
}

describe("InvestmentMoveDialog", () => {
  it("moves cash into investments by default", async () => {
    const onSubmit = renderDialog();
    enterAmount("250.00");
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 250,
          description: COPY.defaultDescriptionToInvestments,
          direction: "toInvestments",
        }),
      );
    });
  });

  it("moves investments back into cash", async () => {
    const onSubmit = renderDialog();
    fireEvent.change(screen.getByLabelText(COPY.directionLabel), {
      target: { value: "toCash" },
    });
    enterAmount("100.00");
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          description: COPY.defaultDescriptionToCash,
          direction: "toCash",
        }),
      );
    });
  });

  it("shows what there is to move", () => {
    renderDialog();
    expect(screen.getByText(COPY.available("$1,000.00"))).toBeDefined();
  });

  it("warns, once the amount is left, when it's more than is available", () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText(COPY.directionLabel), {
      target: { value: "toCash" },
    });
    enterAmount("600.00");
    fireEvent.blur(screen.getByLabelText(COPY.amountLabel));
    expect(screen.getByRole("status").textContent).toBe(
      COPY.amountOverAvailableToCash({ available: "$500.00" }),
    );
  });

  it("doesn't warn before the amount is left", () => {
    renderDialog();
    enterAmount("1200.00");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("still saves more than is available", async () => {
    const onSubmit = renderDialog();
    enterAmount("1200.00");
    fireEvent.blur(screen.getByLabelText(COPY.amountLabel));
    submit();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 1200, direction: "toInvestments" }),
      );
    });
  });

  it("asks for an amount", () => {
    const onSubmit = renderDialog();
    submit();
    expect(screen.getByRole("alert").textContent).toBe(
      FORM_ERRORS_COPY.requiredField({ field: COPY.amountLabel }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for a date", () => {
    const onSubmit = renderDialog();
    fireEvent.change(screen.getByLabelText(COPY.dateLabel), {
      target: { value: "" },
    });
    enterAmount("250.00");
    submit();
    expect(screen.getByRole("alert").textContent).toBe(
      FORM_ERRORS_COPY.requiredField({ field: COPY.dateLabel }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says when the move couldn't be saved", async () => {
    renderDialog(vi.fn().mockRejectedValue(new Error("offline")));
    enterAmount("250.00");
    submit();
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(COPY.submitError);
    });
  });
});
