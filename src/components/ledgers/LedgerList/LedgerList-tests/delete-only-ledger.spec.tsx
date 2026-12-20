import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGER_LIST_ITEM_COPY } from "@/components/ledgers/copy";
import { LedgerList } from "@/components/ledgers/LedgerList";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

function makeLedger(id: string): Ledger {
  return { id, name: `Ledger ${id}`, cashBalance: 10, investmentBalance: 0 };
}

async function openFirstDeleteDialog(ledgers: Ledger[]) {
  render(
    <LedgerList
      ledgers={ledgers}
      isLoading={false}
      onNewLedger={vi.fn()}
      onEditLedger={vi.fn().mockResolvedValue(undefined)}
      onDeleteLedger={vi.fn()}
    />,
  );
  const [menu] = screen.getAllByRole("button", {
    name: LEDGER_LIST_ITEM_COPY.overflowMenuLabel,
  });
  fireEvent.click(menu!);
  fireEvent.click(
    await screen.findByRole("menuitem", {
      name: LEDGER_LIST_ITEM_COPY.deleteMenuLabel,
    }),
  );
  return (await screen.findByRole("alertdialog")).textContent;
}

describe("LedgerList — deleting the only ledger", () => {
  it("warns that a new ledger will replace it", async () => {
    expect(await openFirstDeleteDialog([makeLedger("a")])).toContain(
      LEDGER_LIST_ITEM_COPY.deleteOnlyLedgerNote,
    );
  });

  it("gives no such warning while there is another ledger", async () => {
    expect(
      await openFirstDeleteDialog([makeLedger("a"), makeLedger("b")]),
    ).not.toContain(LEDGER_LIST_ITEM_COPY.deleteOnlyLedgerNote);
  });
});
