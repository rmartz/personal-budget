import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_LIST_ITEM_COPY } from "@/components/ledgers/copy";
import { DeleteLedgerDialog } from "@/components/ledgers/DeleteLedgerDialog";

afterEach(cleanup);

describe("DeleteLedgerDialog", () => {
  it("calls onConfirm when the delete button is clicked", () => {
    const onConfirm = vi.fn();
    render(
      <DeleteLedgerDialog open onOpenChange={vi.fn()} onConfirm={onConfirm} />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_LIST_ITEM_COPY.deleteConfirmButton,
      }),
    );
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("says a new ledger replaces the user's only one", () => {
    render(
      <DeleteLedgerDialog
        isOnlyLedger
        open
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByRole("alertdialog").textContent).toContain(
      LEDGER_LIST_ITEM_COPY.deleteOnlyLedgerNote,
    );
  });

  it("mentions no replacement while the user has other ledgers", () => {
    render(
      <DeleteLedgerDialog open onOpenChange={vi.fn()} onConfirm={vi.fn()} />,
    );
    expect(screen.getByRole("alertdialog").textContent).not.toContain(
      LEDGER_LIST_ITEM_COPY.deleteOnlyLedgerNote,
    );
  });

  it("renders nothing while closed", () => {
    render(
      <DeleteLedgerDialog
        open={false}
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
