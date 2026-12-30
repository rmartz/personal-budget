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
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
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
        {
          amount: 480,
          key: "statementBalance",
          label: STATEMENT,
          optional: true,
        },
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
  // An optional field's label ends in "(optional)".
  return screen.getByLabelText<HTMLInputElement>(label, { exact: false });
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

  it("saves an amount of 0", async () => {
    const { onSubmit } = renderDialog();
    type(TOTAL, "0");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { totalBalance: 0 },
        "2026-12",
      );
    });
  });

  it("refuses to blank a recorded amount", () => {
    const { onSubmit } = renderDialog();
    type(TOTAL, "");
    save();
    expect(input(TOTAL).getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe(
      FORM_ERRORS_COPY.requiredField({ field: TOTAL }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("requires the amount when it is the only field", () => {
    const { onSubmit } = renderDialog({
      fields: [{ amount: undefined, key: "balance", label: STATEMENT }],
    });
    save();
    expect(screen.getByRole("alert").textContent).toBe(
      FORM_ERRORS_COPY.requiredField({ field: STATEMENT }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("requires a required field even when it was blank", () => {
    const { onSubmit } = renderDialog({
      fields: [
        {
          amount: undefined,
          key: "statementBalance",
          label: STATEMENT,
          optional: true,
        },
        { amount: undefined, key: "totalBalance", label: TOTAL },
      ],
    });
    type(STATEMENT, "90");
    save();
    expect(screen.getByRole("alert").textContent).toBe(
      FORM_ERRORS_COPY.requiredField({ field: TOTAL }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("lets an optional field stay blank", async () => {
    const { onSubmit } = renderDialog({
      fields: [
        {
          amount: undefined,
          key: "statementBalance",
          label: STATEMENT,
          optional: true,
        },
        { amount: undefined, key: "totalBalance", label: TOTAL },
      ],
    });
    type(TOTAL, "90");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { totalBalance: 90 },
        "2026-12",
      );
    });
  });

  it("clears an optional amount that is blanked", async () => {
    const { onSubmit } = renderDialog();
    type(STATEMENT, "");
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { statementBalance: null },
        "2026-12",
      );
    });
  });

  describe("with a total that falls back to the statement", () => {
    const fallbackFields = (
      statement: number | undefined,
      total: number | undefined,
    ): MonthBalanceDialogProps["fields"] => [
      {
        amount: statement,
        key: "statementBalance",
        label: STATEMENT,
        optional: true,
      },
      {
        amount: total,
        fallbackKey: "statementBalance",
        key: "totalBalance",
        label: TOTAL,
      },
    ];

    it("leaves the total blank when the statement is entered", async () => {
      const { onSubmit } = renderDialog({
        fields: fallbackFields(undefined, undefined),
      });
      type(STATEMENT, "480");
      save();
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
          { statementBalance: 480 },
          "2026-12",
        );
      });
    });

    it("shows the statement as the blank total's placeholder", () => {
      renderDialog({ fields: fallbackFields(480, undefined) });
      expect(input(TOTAL).placeholder).toBe("480.00");
    });

    it("requires the total when the statement is blank too", () => {
      const { onSubmit } = renderDialog({
        fields: fallbackFields(undefined, undefined),
      });
      save();
      expect(screen.getByRole("alert").textContent).toBe(
        FORM_ERRORS_COPY.requiredField({ field: TOTAL }),
      );
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("clears a recorded total that is blanked beside a statement", async () => {
      const { onSubmit } = renderDialog({ fields: fallbackFields(480, 730) });
      type(TOTAL, "");
      save();
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
          { totalBalance: null },
          "2026-12",
        );
      });
    });
  });

  it("marks an optional field's label", () => {
    renderDialog();
    expect(screen.getByLabelText(optionalLabelText(STATEMENT))).toBeDefined();
  });

  it("saves to the month it opened for, against the amounts it opened with", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const props: MonthBalanceDialogProps = {
      fields: [
        {
          amount: 480,
          key: "statementBalance",
          label: STATEMENT,
          optional: true,
        },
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
          {
            amount: 500,
            key: "statementBalance",
            label: STATEMENT,
            optional: true,
          },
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

  it("saves an unchanged amount that counts as entered again (#1352)", async () => {
    const { onSubmit } = renderDialog({
      fields: [
        { amount: 500, key: "balance", label: "Balance", savesUnchanged: true },
      ],
    });
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { balance: 500 },
        "2026-12",
      );
    });
  });

  it.each([
    ["the newer balance if it was replaced meanwhile", "2026-12", 3200],
    ["its own month's balance once a new month begins", "2027-01", 5000],
  ])("saves for an unedited one %s (#1352)", async (_name, month, saved) => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const dialog = (amount: number, month: string) => (
      <MonthBalanceDialog
        fields={[
          { amount, key: "balance", label: "Balance", savesUnchanged: true },
        ]}
        month={month}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        title="Checking balance"
      />
    );
    const { rerender } = render(dialog(5000, "2026-12"));
    rerender(dialog(3200, month));
    save();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { balance: saved },
        "2026-12",
      );
    });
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
