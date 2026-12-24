import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EDIT_LEDGER_DIALOG_COPY,
  LEDGER_LIST_ITEM_COPY,
} from "@/components/ledgers/copy";
import { LedgerRowActionsView } from "@/components/ledgers/LedgerRowActions";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

function makeLedger(overrides: Partial<Ledger> = {}): Ledger {
  return {
    id: "ledger-1",
    name: "Groceries",
    cashCap: undefined,
    cashBalance: 80,
    investmentBalance: 0,
    goalsCount: 0,
    ...overrides,
  };
}

function renderActions({
  deleteDialogOpen = false,
  onDeleteConfirm = vi.fn(),
} = {}) {
  render(
    <LedgerRowActionsView
      ledger={makeLedger()}
      onEdit={vi.fn().mockResolvedValue(undefined)}
      deleteDialogOpen={deleteDialogOpen}
      onDeleteDialogOpenChange={vi.fn()}
      onDeleteMenuClick={vi.fn()}
      onDeleteConfirm={onDeleteConfirm}
    />,
  );
}

describe("LedgerRowActionsView", () => {
  it("has no Edit button beside the menu (#1207)", () => {
    renderActions();
    expect(
      screen.queryByRole("button", {
        name: EDIT_LEDGER_DIALOG_COPY.editAriaLabel({ name: "Groceries" }),
      }),
    ).toBeNull();
  });

  it("lists Edit in the actions menu (#1207)", async () => {
    renderActions();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    );
    expect(
      await screen.findByRole("menuitem", {
        name: LEDGER_LIST_ITEM_COPY.editMenuLabel,
      }),
    ).toBeDefined();
  });

  it("opens Edit ledger from the menu, filled in with the ledger", async () => {
    renderActions();
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: LEDGER_LIST_ITEM_COPY.editMenuLabel,
      }),
    );
    const name = await screen.findByLabelText(
      EDIT_LEDGER_DIALOG_COPY.nameLabel,
    );
    expect((name as HTMLInputElement).value).toBe("Groceries");
  });

  it("shows the actions menu button", () => {
    renderActions();
    expect(
      screen.getByRole("button", {
        name: LEDGER_LIST_ITEM_COPY.overflowMenuLabel,
      }),
    ).toBeDefined();
  });

  it("confirms the delete from the open dialog", () => {
    const onDeleteConfirm = vi.fn();
    renderActions({ deleteDialogOpen: true, onDeleteConfirm });
    fireEvent.click(
      screen.getByRole("button", {
        name: LEDGER_LIST_ITEM_COPY.deleteConfirmButton,
      }),
    );
    expect(onDeleteConfirm).toHaveBeenCalledOnce();
  });
});
