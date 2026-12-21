import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EDIT_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import {
  EditLedgerDialog,
  type EditLedgerDialogProps,
} from "@/components/ledgers/EditLedgerDialog";

afterEach(cleanup);

function renderOpen(
  initialStarting?: EditLedgerDialogProps["initialStarting"],
) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(
    <EditLedgerDialog
      ledgerId="ledger-1"
      initialName="Travel"
      initialCashCap={undefined}
      initialStarting={initialStarting}
      onSave={onSave}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: `${EDIT_LEDGER_DIALOG_COPY.editButton} Travel`,
    }),
  );
  return onSave;
}

function field(label: string) {
  return screen.getByLabelText<HTMLInputElement>(label);
}

function save() {
  fireEvent.click(
    screen.getByRole("button", { name: EDIT_LEDGER_DIALOG_COPY.saveButton }),
  );
}

describe("EditLedgerDialog — starting balance", () => {
  it("shows its cash and invested parts while it can change", () => {
    renderOpen({ cash: 500, invested: 2000 });
    expect([
      field(EDIT_LEDGER_DIALOG_COPY.startingCashLabel).value,
      field(EDIT_LEDGER_DIALOG_COPY.startingInvestedLabel).value,
    ]).toEqual(["500.00", "2,000.00"]);
  });

  it("hides both fields once it can't", () => {
    renderOpen(undefined);
    expect(
      screen.queryByLabelText(EDIT_LEDGER_DIALOG_COPY.startingCashLabel),
    ).toBeNull();
  });

  it("saves changed parts", async () => {
    const onSave = renderOpen({ cash: 500, invested: 2000 });
    const cash = field(EDIT_LEDGER_DIALOG_COPY.startingCashLabel);
    fireEvent.change(cash, { target: { value: "750" } });
    fireEvent.blur(cash);
    save();
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("ledger-1", {
        name: "Travel",
        cashCap: null,
        startingCash: 750,
        startingInvested: 2000,
      });
    });
  });

  it("leaves it out of a save that didn't change it", async () => {
    const onSave = renderOpen({ cash: 500, invested: 2000 });
    save();
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith("ledger-1", {
        name: "Travel",
        cashCap: null,
      });
    });
  });
});
