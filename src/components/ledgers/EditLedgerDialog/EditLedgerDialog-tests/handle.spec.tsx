import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EDIT_LEDGER_DIALOG_COPY } from "@/components/ledgers/copy";
import { EditLedgerDialog } from "@/components/ledgers/EditLedgerDialog";
import { createDialogHandle } from "@/components/ui/dialog";

afterEach(cleanup);

/** The dialog opened from elsewhere, as a row's "…" menu does (#1207). */
function renderWithHandle() {
  const handle = createDialogHandle();
  const load = vi.fn().mockResolvedValue(undefined);
  render(
    <EditLedgerDialog
      handle={handle}
      ledgerId="ledger-1"
      initialName="Travel"
      initialCashCap={undefined}
      loadStarting={load}
      onSave={vi.fn().mockResolvedValue(undefined)}
    />,
  );
  const open = () => {
    act(() => {
      handle.open(null);
    });
  };
  return { load, open };
}

const nameField = () =>
  screen.findByLabelText<HTMLInputElement>(EDIT_LEDGER_DIALOG_COPY.nameLabel);

describe("EditLedgerDialog — opened by a handle (#1207)", () => {
  it("has no Edit button of its own", () => {
    renderWithHandle();
    expect(
      screen.queryByRole("button", {
        name: EDIT_LEDGER_DIALOG_COPY.editAriaLabel({ name: "Travel" }),
      }),
    ).toBeNull();
  });

  it("loads the starting balance when the handle opens it", async () => {
    const { load, open } = renderWithHandle();
    open();
    await waitFor(() => {
      expect(load).toHaveBeenCalledOnce();
    });
  });

  it("starts from the ledger's name again after a cancelled edit", async () => {
    const { open } = renderWithHandle();
    open();
    fireEvent.change(await nameField(), { target: { value: "Trips" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: EDIT_LEDGER_DIALOG_COPY.cancelButton,
      }),
    );
    await waitFor(() => {
      expect(
        screen.queryByLabelText(EDIT_LEDGER_DIALOG_COPY.nameLabel),
      ).toBeNull();
    });
    open();
    expect((await nameField()).value).toBe("Travel");
  });
});
