import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGERS_PAGE_COPY } from "@/components/ledgers/copy";
import { LedgerList } from "@/components/ledgers/LedgerList";

afterEach(cleanup);

// jsdom has no layout, so these pin the Tailwind classes that keep the
// header inside a 375px screen.
function renderList() {
  render(
    <LedgerList
      ledgers={[
        {
          id: "ledger-1",
          name: "Rainy Day",
          cashBalance: 120,
          investmentBalance: 0,
        },
      ]}
      isLoading={false}
      onNewLedger={vi.fn()}
      onEditLedger={vi.fn().mockResolvedValue(undefined)}
      onDeleteLedger={vi.fn()}
    />,
  );
}

describe("LedgerList — phone width", () => {
  it("lets the header's buttons wrap below the title", () => {
    renderList();
    const header = screen.getByRole("heading", {
      level: 1,
      name: LEDGERS_PAGE_COPY.title,
    }).parentElement?.parentElement;
    expect(header?.className).toContain("flex-wrap");
  });

  it("lets the header's buttons wrap among themselves", () => {
    renderList();
    const actions = screen.getByRole("button", {
      name: LEDGERS_PAGE_COPY.newLedgerButton,
    }).parentElement;
    expect(actions?.className).toContain("flex-wrap");
  });
});
