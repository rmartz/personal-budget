import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { optionalLabelText } from "@/components/field-label/FieldLabel";
import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";
import { FORM_ERRORS_COPY } from "@/lib/form-errors.copy";

afterEach(cleanup);

function renderDialog(defaultDescription?: string) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <EditTransactionDialog
      open
      onOpenChange={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      initialDate="2026-03-09"
      initialAmount={500}
      initialDescription="Bonus"
      {...(defaultDescription !== undefined ? { defaultDescription } : {})}
    />,
  );
  return onSubmit;
}

function clearDescriptionAndSave(optional = true) {
  fireEvent.change(
    screen.getByLabelText(
      optional
        ? optionalLabelText(COPY.descriptionLabel)
        : COPY.descriptionLabel,
    ),
    {
      target: { value: "  " },
    },
  );
  fireEvent.click(screen.getByRole("button", { name: COPY.submitButton }));
}

describe("EditTransactionDialog — default description", () => {
  it("saves a blank description as the default", async () => {
    const onSubmit = renderDialog("Windfall");
    clearDescriptionAndSave();
    await vi.waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ description: "Windfall" }),
      );
    });
  });

  it("shows the default as the placeholder", () => {
    renderDialog("Windfall");
    expect(
      screen
        .getByLabelText(optionalLabelText(COPY.descriptionLabel))
        .getAttribute("placeholder"),
    ).toBe("Windfall");
  });

  it("still requires a description with no default", () => {
    renderDialog();
    clearDescriptionAndSave(false);
    expect(
      screen.getByText(
        FORM_ERRORS_COPY.requiredField({ field: COPY.descriptionLabel }),
      ),
    ).toBeDefined();
  });
});
