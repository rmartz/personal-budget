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
  HoldingDialog,
  type HoldingDialogProps,
} from "@/components/investments/HoldingDialog/HoldingDialog";
import { HOLDING_DIALOG_COPY } from "@/components/investments/HoldingDialog/HoldingDialog.copy";
import { HOLDING_SETTLEMENT_FIELD_COPY } from "@/components/investments/HoldingSettlementField";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";
import { makeInvestmentAccount } from "@/lib/reconciliation/fixtures";
import { HoldingValueSaveError } from "@/lib/reconciliation/holding-value-save-error";

afterEach(cleanup);

const ACCOUNTS = [
  {
    id: "thrift",
    name: "Thrift Checking",
    tier: ReconciliationAccountTier.ShortTerm,
  },
];

function renderDialog(overrides: Partial<HoldingDialogProps> = {}) {
  const onClose = vi.fn();
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <HoldingDialog
      accounts={ACCOUNTS}
      onClose={onClose}
      onSubmit={onSubmit}
      {...overrides}
    />,
  );
  return { onClose, onSubmit };
}

function fill(name: string, targetPercent: string) {
  fireEvent.change(screen.getByLabelText(HOLDING_DIALOG_COPY.nameLabel), {
    target: { value: name },
  });
  fireEvent.change(
    screen.getByLabelText(HOLDING_DIALOG_COPY.targetPercentLabel),
    { target: { value: targetPercent } },
  );
}

function save() {
  fireEvent.click(screen.getByText(HOLDING_DIALOG_COPY.saveButton));
}

describe("HoldingDialog — title", () => {
  it("titles a new holding", () => {
    renderDialog();
    expect(screen.getByText(HOLDING_DIALOG_COPY.addTitle)).toBeDefined();
  });

  it("titles an existing holding", () => {
    renderDialog({ holding: makeInvestmentAccount() });
    expect(screen.getByText(HOLDING_DIALOG_COPY.editTitle)).toBeDefined();
  });
});

describe("HoldingDialog — retrying", () => {
  it("closes when saving again works", async () => {
    const { onClose } = renderDialog({
      onSubmit: vi
        .fn()
        .mockRejectedValueOnce(new Error("denied"))
        .mockResolvedValue(undefined),
    });
    fill("Bonds", "40");
    save();
    await screen.findByText(HOLDING_DIALOG_COPY.submitError);
    save();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});

describe("HoldingDialog — Escape", () => {
  it("closes the dialog", () => {
    const { onClose } = renderDialog();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("is ignored while saving", () => {
    const { onClose } = renderDialog({
      onSubmit: () => new Promise(() => undefined),
    });
    fill("Bonds", "40");
    save();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("HoldingDialog — editing", () => {
  it("starts from the holding's name", () => {
    renderDialog({ holding: makeInvestmentAccount({ name: "Bonds" }) });
    expect(screen.getByDisplayValue("Bonds")).toBeDefined();
  });

  it("starts from the holding's target", () => {
    renderDialog({ holding: makeInvestmentAccount({ targetPercent: 35 }) });
    expect(screen.getByDisplayValue("35")).toBeDefined();
  });
});

describe("HoldingDialog — validation", () => {
  it("requires a name", () => {
    renderDialog();
    fill("  ", "40");
    save();
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: HOLDING_DIALOG_COPY.nameLabel,
        }),
      ),
    ).toBeDefined();
  });

  it("requires a target", () => {
    renderDialog();
    fill("Bonds", "");
    save();
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({
          field: HOLDING_DIALOG_COPY.targetPercentField,
        }),
      ),
    ).toBeDefined();
  });

  it.each(["-1", "100.5"])("rejects a target of %s", (targetPercent) => {
    renderDialog();
    fill("Bonds", targetPercent);
    save();
    expect(
      screen.getByText(HOLDING_DIALOG_COPY.targetPercentInvalidError),
    ).toBeDefined();
  });

  it("does not save invalid values", () => {
    const { onSubmit } = renderDialog();
    fill("", "40");
    save();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("HoldingDialog — saving", () => {
  it.each([
    { entered: "40", targetPercent: 40 },
    { entered: "0", targetPercent: 0 },
    { entered: "33.5", targetPercent: 33.5 },
  ])("saves a target of $entered", ({ entered, targetPercent }) => {
    const { onSubmit } = renderDialog();
    fill(" Bonds ", entered);
    save();
    expect(onSubmit).toHaveBeenCalledWith(
      { name: "Bonds", targetPercent },
      undefined,
    );
  });

  it("closes once saved", async () => {
    const { onClose } = renderDialog();
    fill("Bonds", "40");
    save();
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it("cannot be cancelled while saving", () => {
    renderDialog({ onSubmit: () => new Promise(() => undefined) });
    fill("Bonds", "40");
    save();
    expect(
      screen.getByText(HOLDING_DIALOG_COPY.cancelButton).closest("button")
        ?.disabled,
    ).toBe(true);
  });

  it("shows an error when saving fails", async () => {
    renderDialog({ onSubmit: vi.fn().mockRejectedValue(new Error("denied")) });
    fill("Bonds", "40");
    save();
    expect(
      await screen.findByText(HOLDING_DIALOG_COPY.submitError),
    ).toBeDefined();
  });
});

describe("HoldingDialog — current value", () => {
  const valueLabel = optionalLabelText(HOLDING_DIALOG_COPY.currentValueLabel);

  it("asks for it when adding a holding", () => {
    renderDialog();
    expect(screen.getByLabelText(valueLabel)).toBeDefined();
  });

  it("doesn't ask for it when editing a holding", () => {
    renderDialog({ holding: makeInvestmentAccount() });
    expect(screen.queryByLabelText(valueLabel)).toBeNull();
  });

  it("saves the entered value with the holding", () => {
    const { onSubmit } = renderDialog();
    fill("Bonds", "40");
    fireEvent.change(screen.getByLabelText(valueLabel), {
      target: { value: "6400" },
    });
    save();
    expect(onSubmit).toHaveBeenCalledWith(
      { name: "Bonds", targetPercent: 40 },
      6400,
    );
  });

  it("says the holding was added when only its value failed", async () => {
    renderDialog({
      onSubmit: () =>
        Promise.reject(new HoldingValueSaveError("offline", false)),
    });
    fill("Bonds", "40");
    save();
    expect((await screen.findByRole("alert")).textContent).toBe(
      HOLDING_DIALOG_COPY.currentValueSaveError,
    );
  });

  it("keeps the added holding's name while its value is pending", () => {
    renderDialog({ valuePending: true });
    expect(
      screen.getByLabelText<HTMLInputElement>(HOLDING_DIALOG_COPY.nameLabel)
        .disabled,
    ).toBe(true);
  });

  it("says the month closed and offers no retry", async () => {
    renderDialog({
      onSubmit: () => Promise.reject(new HoldingValueSaveError("closed", true)),
    });
    fill("Bonds", "40");
    save();
    expect((await screen.findByRole("alert")).textContent).toBe(
      HOLDING_DIALOG_COPY.monthClosedError,
    );
  });

  it("can't save again once the month has closed", async () => {
    renderDialog({
      onSubmit: () => Promise.reject(new HoldingValueSaveError("closed", true)),
    });
    fill("Bonds", "40");
    save();
    await screen.findByRole("alert");
    expect(
      screen
        .getByRole("button", { name: HOLDING_DIALOG_COPY.saveButton })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
});

describe("HoldingDialog — settlement account", () => {
  const chooseAccount = (value: string) => {
    fireEvent.change(
      screen.getByLabelText(new RegExp(HOLDING_SETTLEMENT_FIELD_COPY.label)),
      { target: { value } },
    );
  };

  it("saves the account the holding settles through", () => {
    const { onSubmit } = renderDialog();
    fill("Bonds", "40");
    chooseAccount("thrift");
    save();
    expect(onSubmit).toHaveBeenCalledWith(
      { name: "Bonds", settlementAccountId: "thrift", targetPercent: 40 },
      undefined,
    );
  });

  it("starts from the holding's account", () => {
    renderDialog({
      holding: makeInvestmentAccount({ settlementAccountId: "thrift" }),
    });
    const select = screen.getByLabelText<HTMLSelectElement>(
      new RegExp(HOLDING_SETTLEMENT_FIELD_COPY.label),
    );
    expect(select.value).toBe("thrift");
  });

  it("saves an account deleted elsewhere as the one Reconcile chooses", () => {
    const { onSubmit } = renderDialog({
      holding: makeInvestmentAccount({
        name: "Bonds",
        settlementAccountId: "gone",
        targetPercent: 40,
      }),
    });
    save();
    const [saved] = onSubmit.mock.calls[0] as [
      { settlementAccountId?: string },
    ];
    expect(saved.settlementAccountId).toBeUndefined();
  });
});
