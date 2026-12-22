import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  UpdateBalanceDialog,
  type UpdateBalanceDialogProps,
} from "@/components/month-balances/UpdateBalanceDialog";
import { UPDATE_BALANCE_DIALOG_COPY } from "@/components/month-balances/UpdateBalanceDialog/UpdateBalanceDialog.copy";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";

afterEach(cleanup);

function renderDialog(overrides: Partial<UpdateBalanceDialogProps> = {}) {
  const props: UpdateBalanceDialogProps = {
    fields: [{ amount: 2450, id: "balance", label: "Balance" }],
    month: "December 2026",
    name: "Checking",
    onClose: vi.fn(),
    onSubmit: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
  render(<UpdateBalanceDialog {...props} />);
  return props;
}

const field = () => screen.getByLabelText<HTMLInputElement>("Balance");
const save = () => {
  fireEvent.click(
    screen.getByRole("button", { name: UPDATE_BALANCE_DIALOG_COPY.saveButton }),
  );
};

describe("UpdateBalanceDialog", () => {
  it("says which month the balance is for", () => {
    renderDialog();
    expect(
      screen.getByText(UPDATE_BALANCE_DIALOG_COPY.description("December 2026")),
    ).toBeDefined();
  });

  it("fills in the month's stored balance", () => {
    renderDialog();
    expect(field().value).toBe("2,450.00");
  });

  it("saves the balance entered", async () => {
    const { onSubmit } = renderDialog();
    fireEvent.change(field(), { target: { value: "3100" } });
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ balance: 3100 });
    });
  });

  it("saves a cleared balance as none", async () => {
    const { onSubmit } = renderDialog();
    fireEvent.change(field(), { target: { value: "" } });
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ balance: undefined });
    });
  });

  it("saves nothing when no balance was changed", async () => {
    const { onClose, onSubmit } = renderDialog();
    save();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("saves only the balances changed", async () => {
    const { onSubmit } = renderDialog({
      fields: [
        { amount: 820, id: "statement", label: "Statement" },
        { id: "total", label: "Total" },
      ],
    });
    fireEvent.change(screen.getByLabelText("Total"), {
      target: { value: "900" },
    });
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ total: 900 });
    });
  });

  it("closes once saved", async () => {
    const { onClose } = renderDialog();
    fireEvent.change(field(), { target: { value: "3100" } });
    save();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it("says when the balance couldn't be saved", async () => {
    renderDialog({ onSubmit: () => Promise.reject(new Error("offline")) });
    fireEvent.change(field(), { target: { value: "3100" } });
    save();
    expect((await screen.findByRole("alert")).textContent).toBe(
      UPDATE_BALANCE_DIALOG_COPY.saveError,
    );
  });

  it("says the month has closed and offers no retry", async () => {
    renderDialog({
      onSubmit: () => Promise.reject(new MonthClosedError("2026-12")),
    });
    fireEvent.change(field(), { target: { value: "3100" } });
    save();
    await screen.findByRole("alert");
    expect(
      screen
        .getByRole("button", { name: UPDATE_BALANCE_DIALOG_COPY.saveButton })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
});
