import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_TRANSACTION_DIALOG_COPY as COPY,
  EditTransactionDialog,
} from "@/components/ledger-transactions/EditTransactionDialog";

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

function clearDescriptionAndSave() {
  fireEvent.change(screen.getByLabelText(COPY.descriptionLabel), {
    target: { value: "  " },
  });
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
      screen.getByLabelText(COPY.descriptionLabel).getAttribute("placeholder"),
    ).toBe("Windfall");
  });

  it("still requires a description with no default", () => {
    renderDialog();
    clearDescriptionAndSave();
    expect(screen.getByText(COPY.descriptionRequiredError)).toBeDefined();
  });
});
