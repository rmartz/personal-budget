import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RecordTradesDialog } from "@/components/investments/RecordTradesDialog/RecordTradesDialog";
import { RECORD_TRADES_DIALOG_COPY as COPY } from "@/components/investments/RecordTradesDialog/RecordTradesDialog.copy";
import type { TradeRow } from "@/lib/investment-trades/new-trade";

afterEach(cleanup);

const HOLDINGS = [
  { id: "bonds", name: "Bonds" },
  { id: "stocks", name: "US Stocks" },
];

function renderDialog(
  initialRows: TradeRow[],
  onSubmit: (trades: unknown) => Promise<unknown> = () => Promise.resolve(),
) {
  const onClose = vi.fn();
  render(
    <RecordTradesDialog
      holdings={HOLDINGS}
      initialRows={initialRows}
      onClose={onClose}
      onSubmit={onSubmit}
      today="2026-12-22"
    />,
  );
  return { onClose };
}

const BLANK: TradeRow[] = [
  { holdingId: "bonds", kind: "buy" },
  { holdingId: "stocks", kind: "buy" },
];

describe("RecordTradesDialog", () => {
  it("starts each holding at its pre-filled amount", () => {
    renderDialog([
      { amount: 480, holdingId: "bonds", kind: "sell" },
      { holdingId: "stocks", kind: "sell" },
    ]);
    const bonds = screen.getByLabelText<HTMLInputElement>(
      COPY.amountLabel({ holding: "Bonds" }),
    );
    expect(bonds.value).toBe("480.00");
  });

  it("saves only the holdings with an amount, on the date chosen", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog(BLANK, onSubmit);
    fireEvent.change(
      screen.getByLabelText(COPY.amountLabel({ holding: "US Stocks" })),
      { target: { value: "120" } },
    );
    fireEvent.change(
      screen.getByLabelText(COPY.kindLabel({ holding: "US Stocks" })),
      { target: { value: "sell" } },
    );
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    await screen.findByRole("button", { name: COPY.saveButton });
    expect(onSubmit).toHaveBeenCalledWith([
      { amount: 120, date: "2026-12-22", holdingId: "stocks", kind: "sell" },
    ]);
  });

  it("asks for an amount when every row is blank", () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog(BLANK, onSubmit);
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(screen.getByRole("alert").textContent).toBe(COPY.noAmountError);
  });

  it("doesn't save without a date", () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog([{ amount: 50, holdingId: "bonds", kind: "buy" }], onSubmit);
    fireEvent.change(screen.getByLabelText(COPY.dateLabel), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says when the trades couldn't be saved, and stays open", async () => {
    const { onClose } = renderDialog(
      [{ amount: 50, holdingId: "bonds", kind: "buy" }],
      () => Promise.reject(new Error("offline")),
    );
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      COPY.submitError,
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
