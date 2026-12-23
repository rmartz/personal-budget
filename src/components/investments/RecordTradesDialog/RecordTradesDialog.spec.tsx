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
  recommendedAmount?: number,
) {
  const onClose = vi.fn();
  render(
    <RecordTradesDialog
      holdings={HOLDINGS}
      initialRows={initialRows}
      onClose={onClose}
      onSubmit={onSubmit}
      recommendedAmount={recommendedAmount}
      today="2026-12-22"
    />,
  );
  return { onClose };
}

describe("RecordTradesDialog", () => {
  it("starts each recommended holding at its pre-filled amount", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "sell" }]);
    const bonds = screen.getByLabelText<HTMLInputElement>(
      COPY.amountLabel({ holding: "Bonds" }),
    );
    expect(bonds.value).toBe("480.00");
  });

  it("shows no row for a holding the recommendation leaves out", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "sell" }]);
    expect(
      screen.queryByLabelText(COPY.amountLabel({ holding: "US Stocks" })),
    ).toBeNull();
  });

  it("offers to add only the holdings not already shown", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "sell" }]);
    const options = [
      ...screen.getByLabelText<HTMLSelectElement>(COPY.addHoldingLabel).options,
    ].map(({ textContent }) => textContent);
    expect(options).toEqual([COPY.addHoldingPlaceholder, "US Stocks"]);
  });

  it("adds a chosen holding as an empty buy", () => {
    renderDialog([]);
    fireEvent.change(screen.getByLabelText(COPY.addHoldingLabel), {
      target: { value: "stocks" },
    });
    expect(
      screen.getByLabelText<HTMLSelectElement>(
        COPY.kindLabel({ holding: "US Stocks" }),
      ).value,
    ).toBe("buy");
  });

  it("puts the way to add a holding above the total", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "buy" }]);
    const add = screen.getByLabelText(COPY.addHoldingLabel);
    const total = screen.getByText(COPY.totalBought({ amount: "$480.00" }));
    expect(
      add.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("hides the way to add a holding once every holding is shown", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "sell" }]);
    fireEvent.change(screen.getByLabelText(COPY.addHoldingLabel), {
      target: { value: "stocks" },
    });
    expect(screen.queryByLabelText(COPY.addHoldingLabel)).toBeNull();
  });

  it("removes a row and offers its holding again", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "sell" }]);
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.removeLabel({ holding: "Bonds" }),
      }),
    );
    const options = [
      ...screen.getByLabelText<HTMLSelectElement>(COPY.addHoldingLabel).options,
    ].map(({ textContent }) => textContent);
    expect(options).toContain("Bonds");
  });

  it("restores a recommended holding's trade when it is added back", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "sell" }]);
    fireEvent.click(
      screen.getByRole("button", {
        name: COPY.removeLabel({ holding: "Bonds" }),
      }),
    );
    fireEvent.change(screen.getByLabelText(COPY.addHoldingLabel), {
      target: { value: "bonds" },
    });
    expect(
      screen.getByLabelText<HTMLInputElement>(
        COPY.amountLabel({ holding: "Bonds" }),
      ).value,
    ).toBe("480.00");
  });

  it("totals sales alone as a positive amount sold", () => {
    renderDialog([
      { amount: 480, holdingId: "bonds", kind: "sell" },
      { amount: 20, holdingId: "stocks", kind: "sell" },
    ]);
    expect(
      screen.getByText(COPY.totalSold({ amount: "$500.00" })),
    ).toBeDefined();
  });

  describe("with buys and sales together", () => {
    const mixed: TradeRow[] = [
      { amount: 480, holdingId: "bonds", kind: "sell" },
      { amount: 80, holdingId: "stocks", kind: "buy" },
    ];

    it("shows what was bought", () => {
      renderDialog(mixed);
      expect(
        screen.getByText(COPY.mixedBought({ amount: "$80.00" })),
      ).toBeDefined();
    });

    it("shows what was sold", () => {
      renderDialog(mixed);
      expect(
        screen.getByText(COPY.mixedSold({ amount: "$480.00" })),
      ).toBeDefined();
    });

    it("shows the net trade in its direction", () => {
      renderDialog(mixed);
      expect(
        screen.getByText(COPY.netSell({ amount: "$400.00" })),
      ).toBeDefined();
    });
  });

  it("updates the total as an amount changes", () => {
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "buy" }]);
    fireEvent.change(
      screen.getByLabelText(COPY.amountLabel({ holding: "Bonds" })),
      { target: { value: "500" } },
    );
    expect(
      screen.getByText(COPY.totalBought({ amount: "$500.00" })),
    ).toBeDefined();
  });

  it("shows the recommended trade beside the total", () => {
    renderDialog(
      [{ amount: 480, holdingId: "bonds", kind: "sell" }],
      undefined,
      -480,
    );
    expect(
      screen.getByText(COPY.recommendedSell({ amount: "$480.00" })),
    ).toBeDefined();
  });

  it("saves only the rows with an amount, on the date chosen", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog([{ amount: 480, holdingId: "bonds", kind: "sell" }], onSubmit);
    fireEvent.change(screen.getByLabelText(COPY.addHoldingLabel), {
      target: { value: "stocks" },
    });
    fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
    await screen.findByRole("button", { name: COPY.saveButton });
    expect(onSubmit).toHaveBeenCalledWith([
      { amount: 480, date: "2026-12-22", holdingId: "bonds", kind: "sell" },
    ]);
  });

  it("asks for an amount when there is none", () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    renderDialog([], onSubmit);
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
