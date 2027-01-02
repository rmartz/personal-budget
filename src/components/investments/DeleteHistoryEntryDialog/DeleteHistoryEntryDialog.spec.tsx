import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DeleteHistoryEntryDialog,
  type DeleteHistoryEntryDialogProps,
} from "@/components/investments/DeleteHistoryEntryDialog/DeleteHistoryEntryDialog";
import { DELETE_HISTORY_ENTRY_DIALOG_COPY as COPY } from "@/components/investments/DeleteHistoryEntryDialog/DeleteHistoryEntryDialog.copy";
import { formatCalendarDay } from "@/lib/dates";
import {
  makeHoldingValue,
  makeInvestmentTrade,
} from "@/lib/investment-trades/fixtures";

afterEach(cleanup);

const sale = makeInvestmentTrade({
  amount: 480,
  date: "2026-12-22",
  kind: "sell",
});
const saleText = {
  amount: "$480.00",
  date: formatCalendarDay("2026-12-22"),
  holding: "Bonds",
};
const valueEvent: DeleteHistoryEntryDialogProps["event"] = {
  entry: makeHoldingValue({ date: "2026-11-01", value: 9600 }),
  kind: "value",
};

function renderDialog(overrides: Partial<DeleteHistoryEntryDialogProps> = {}) {
  const onClose = vi.fn();
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  render(
    <DeleteHistoryEntryDialog
      event={{ kind: "trade", trade: sale }}
      holdingName="Bonds"
      onClose={onClose}
      onConfirm={onConfirm}
      {...overrides}
    />,
  );
  return { onClose, onConfirm };
}

function confirmDelete() {
  fireEvent.click(screen.getByRole("button", { name: COPY.confirmButton }));
}

describe("DeleteHistoryEntryDialog", () => {
  it("names a sale by its amount, holding and date, for a screen reader too", () => {
    renderDialog();
    expect(
      screen.getByRole("alertdialog", {
        description: COPY.saleMessage(saleText),
        name: COPY.tradeTitle,
      }),
    ).toBeDefined();
  });

  it("names a purchase as one", () => {
    renderDialog({ event: { kind: "trade", trade: { ...sale, kind: "buy" } } });
    expect(screen.getByText(COPY.purchaseMessage(saleText))).toBeDefined();
  });

  it("names an entered value by its amount, holding and date", () => {
    renderDialog({ event: valueEvent });
    expect(
      screen.getByText(
        COPY.valueMessage({
          amount: "$9,600.00",
          date: formatCalendarDay("2026-11-01"),
          holding: "Bonds",
        }),
      ),
    ).toBeDefined();
  });

  it("says when the trade's holding has been deleted", () => {
    renderDialog({ holdingName: undefined });
    expect(
      screen.getByText(COPY.saleMessage({ ...saleText, holding: undefined })),
    ).toBeDefined();
  });

  it("does not delete when cancelled", () => {
    const { onConfirm } = renderDialog();
    fireEvent.click(screen.getByText(COPY.cancelButton));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("closes when cancelled", () => {
    const { onClose } = renderDialog();
    fireEvent.click(screen.getByText(COPY.cancelButton));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes once deleted", async () => {
    const { onClose } = renderDialog();
    confirmDelete();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it("cannot be confirmed twice", () => {
    renderDialog({ onConfirm: () => new Promise(() => undefined) });
    confirmDelete();
    expect(
      screen.getByText(COPY.deletingButton).closest("button")?.disabled,
    ).toBe(true);
  });

  it("ignores Escape while deleting", () => {
    const { onClose } = renderDialog({
      onConfirm: () => new Promise(() => undefined),
    });
    confirmDelete();
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays open with an error when deleting a trade fails", async () => {
    renderDialog({ onConfirm: vi.fn().mockRejectedValue(new Error("denied")) });
    confirmDelete();
    expect(await screen.findByText(COPY.deleteTradeError)).toBeDefined();
  });

  it("says a value couldn't be deleted when that fails", async () => {
    renderDialog({
      event: valueEvent,
      onConfirm: vi.fn().mockRejectedValue(new Error("denied")),
    });
    confirmDelete();
    expect(await screen.findByText(COPY.deleteValueError)).toBeDefined();
  });
});
