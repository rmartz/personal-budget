import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AddDepositDialog } from "@/components/ledgers/AddDepositDialog";
import { ADD_DEPOSIT_DIALOG_COPY } from "@/components/ledgers/AddDepositDialog/AddDepositDialog.copy";

afterEach(cleanup);

describe("AddDepositDialog — title and focus", () => {
  it("names the Ledger in the title", () => {
    render(
      <AddDepositDialog
        open={true}
        onSubmit={vi.fn()}
        onOpenChange={vi.fn()}
        isSubmitting={false}
        ledgerName="Car Maintenance"
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: ADD_DEPOSIT_DIALOG_COPY.titleInLedger({
          ledgerName: "Car Maintenance",
        }),
      }),
    ).toBeDefined();
  });

  it("breaks a long Ledger name in the title", () => {
    const longName = "Emergency-Car-Maintenance-And-Repairs-Fund";
    render(
      <AddDepositDialog
        open={true}
        onSubmit={vi.fn()}
        onOpenChange={vi.fn()}
        isSubmitting={false}
        ledgerName={longName}
      />,
    );
    const title = screen.getByRole("heading", {
      name: ADD_DEPOSIT_DIALOG_COPY.titleInLedger({
        ledgerName: longName,
      }),
    });
    expect(title.className).toContain("wrap-anywhere");
  });

  it("opens with the amount focused, not the date", async () => {
    render(
      <AddDepositDialog
        open={true}
        onSubmit={vi.fn()}
        onOpenChange={vi.fn()}
        isSubmitting={false}
      />,
    );
    const amount = screen.getByLabelText(ADD_DEPOSIT_DIALOG_COPY.amountLabel);
    await waitFor(() => {
      expect(document.activeElement).toBe(amount);
    });
  });
});
