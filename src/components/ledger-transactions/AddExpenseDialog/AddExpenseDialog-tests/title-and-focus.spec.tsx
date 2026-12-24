import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AddExpenseDialog } from "@/components/ledger-transactions/AddExpenseDialog/AddExpenseDialog";
import { ADD_EXPENSE_DIALOG_COPY } from "@/components/ledger-transactions/AddExpenseDialog/AddExpenseDialog.copy";

afterEach(cleanup);

describe("AddExpenseDialog — title and focus", () => {
  it("names the Ledger in the title", () => {
    render(
      <AddExpenseDialog
        open={true}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
        isSubmitting={false}
        ledgerName="Car Maintenance"
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: ADD_EXPENSE_DIALOG_COPY.titleInLedger({
          ledgerName: "Car Maintenance",
        }),
      }),
    ).toBeDefined();
  });

  it("breaks a long Ledger name in the title", () => {
    const longName = "Emergency-Car-Maintenance-And-Repairs-Fund";
    render(
      <AddExpenseDialog
        open={true}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
        isSubmitting={false}
        ledgerName={longName}
      />,
    );
    const title = screen.getByRole("heading", {
      name: ADD_EXPENSE_DIALOG_COPY.titleInLedger({
        ledgerName: longName,
      }),
    });
    expect(title.className).toContain("wrap-anywhere");
  });

  it("opens with the amount focused, not the date", async () => {
    render(
      <AddExpenseDialog
        open={true}
        onSubmit={vi.fn()}
        onClose={vi.fn()}
        isSubmitting={false}
      />,
    );
    const amount = screen.getByLabelText(ADD_EXPENSE_DIALOG_COPY.amountLabel);
    await waitFor(() => {
      expect(document.activeElement).toBe(amount);
    });
  });
});
