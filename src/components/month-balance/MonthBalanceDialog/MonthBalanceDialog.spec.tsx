import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  MonthBalanceDialog,
  type MonthBalanceDialogProps,
} from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog";
import { MONTH_BALANCE_DIALOG_COPY as COPY } from "@/components/month-balance/MonthBalanceDialog/MonthBalanceDialog.copy";
import { MonthClosedError } from "@/lib/reconciliation/month-closed-error";

afterEach(cleanup);

const STATEMENT = "Statement balance";
const TOTAL = "Total balance";

function renderDialog(overrides: Partial<MonthBalanceDialogProps> = {}) {
  const onClose = vi.fn();
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <MonthBalanceDialog
      fields={[
        { amount: 480, key: "statementBalance", label: STATEMENT },
        { amount: 730, key: "totalBalance", label: TOTAL },
      ]}
      month="2026-12"
      onClose={onClose}
      onSubmit={onSubmit}
      title="Rewards Card balances"
      {...overrides}
    />,
  );
  return { onClose, onSubmit };
}

function input(label: string): HTMLInputElement {
  return screen.getByLabelText<HTMLInputElement>(optionalLabelText(label));
}

function type(label: string, value: string) {
  fireEvent.change(input(label), { target: { value } });
}

function save() {
  fireEvent.click(screen.getByRole("button", { name: COPY.saveButton }));
}

describe("MonthBalanceDialog", () => {
  it("names the month the balances are for", () => {
    renderDialog();
    expect(screen.getByText(COPY.hint("December 2026"))).toBeDefined();
  });

  it("starts from the month's stored amounts", () => {
    renderDialog();
    expect(input(TOTAL).value).toBe("730.00");
  });

  it("saves only the amounts that changed", async () => {
    const { onSubmit } = renderDialog();
    type(STATEMENT, "512.34");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { statementBalance: 512.34 },
        "2026-12",
      );
    });
  });

  it("saves a cleared amount as undefined, to clear it", async () => {
    const { onSubmit } = renderDialog();
    type(TOTAL, "");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { totalBalance: undefined },
        "2026-12",
      );
    });
  });

  it("saves to the month it opened for, against the amounts it opened with", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const props: MonthBalanceDialogProps = {
      fields: [
        { amount: 480, key: "statementBalance", label: STATEMENT },
        { amount: 730, key: "totalBalance", label: TOTAL },
      ],
      month: "2026-12",
      onClose: vi.fn(),
      onSubmit,
      title: "Rewards Card balances",
    };
    const { rerender } = render(<MonthBalanceDialog {...props} />);
    // A new month begins, and the record it shows changes, while it is open.
    rerender(
      <MonthBalanceDialog
        {...props}
        fields={[
          { amount: 500, key: "statementBalance", label: STATEMENT },
          { amount: undefined, key: "totalBalance", label: TOTAL },
        ]}
        month="2027-01"
      />,
    );
    type(TOTAL, "755");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { totalBalance: 755 },
        "2026-12",
      );
    });
  });

  it("closes without saving when nothing changed", () => {
    const { onClose, onSubmit } = renderDialog();
    save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes once the balances are saved", async () => {
    const { onClose } = renderDialog();
    type(STATEMENT, "1");
    save();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it("stays open with an error when the save fails", async () => {
    const { onClose } = renderDialog({
      onSubmit: vi.fn().mockRejectedValue(new Error("boom")),
    });
    type(STATEMENT, "1");
    save();
    expect((await screen.findByRole("alert")).textContent).toBe(COPY.saveError);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("blocks saving once the month has closed", async () => {
    renderDialog({
      onSubmit: vi.fn().mockRejectedValue(new MonthClosedError("2026-12")),
    });
    type(STATEMENT, "1");
    save();
    expect((await screen.findByRole("alert")).textContent).toBe(
      COPY.monthClosedError("December 2026"),
    );
    expect(
      screen
        .getByRole("button", { name: COPY.saveButton })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
});
