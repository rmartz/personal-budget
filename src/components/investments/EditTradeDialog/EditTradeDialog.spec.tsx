import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EditTradeDialog,
  type TradeCorrection,
} from "@/components/investments/EditTradeDialog/EditTradeDialog";
import { EDIT_TRADE_DIALOG_COPY as COPY } from "@/components/investments/EditTradeDialog/EditTradeDialog.copy";
import { makeInvestmentTrade } from "@/lib/investment-trades/fixtures";

afterEach(cleanup);

function renderDialog(
  onSubmit: (correction: TradeCorrection) => Promise<unknown> = () =>
    Promise.resolve(),
) {
  const onClose = vi.fn();
  render(
    <EditTradeDialog
      holdingName="US Stocks"
      onClose={onClose}
      onSubmit={onSubmit}
      trade={makeInvestmentTrade({
        amount: 750,
        date: "2026-12-12",
        kind: "buy",
      })}
    />,
  );
  return { onClose };
}

describe("EditTradeDialog", () => {
  it("opens with the trade's amount", () => {
    renderDialog();
    expect(
      screen.getByLabelText<HTMLInputElement>(COPY.amountLabel).value,
    ).toBe("750.00");
  });

  it("saves the corrected day, direction and amount", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog(onSubmit);
    fireEvent.change(screen.getByLabelText(COPY.dateLabel), {
      target: { value: "2026-12-14" },
    });
    fireEvent.change(screen.getByLabelText(COPY.kindLabel), {
      target: { value: "sell" },
    });
    const amount = screen.getByLabelText(COPY.amountLabel);
    fireEvent.change(amount, { target: { value: "820" } });
    fireEvent.blur(amount);
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        amount: 820,
        date: "2026-12-14",
        kind: "sell",
      });
    });
  });

  it("refuses an amount of zero", () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog(onSubmit);
    const amount = screen.getByLabelText(COPY.amountLabel);
    fireEvent.change(amount, { target: { value: "0" } });
    fireEvent.blur(amount);
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(screen.getByText(COPY.amountRequiredError)).toBeDefined();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
