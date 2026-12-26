import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LedgerList } from "@/components/ledgers/LedgerList";
import { stubSwipeActionsWidth } from "@/components/swipe-reveal/SwipeReveal/SwipeReveal-tests/stub-actions-width";

stubSwipeActionsWidth(160);
afterEach(cleanup);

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
        {
          id: "ledger-2",
          name: "Travel",
          cashBalance: 80,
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

function rows() {
  return [...document.querySelectorAll<HTMLElement>("[data-swipe-content]")];
}

function swipeOpen(row: HTMLElement) {
  const touch = { pointerType: "touch" };
  fireEvent.pointerDown(row, { ...touch, clientX: 300, clientY: 40 });
  fireEvent.pointerMove(row, { ...touch, clientX: 180, clientY: 40 });
  fireEvent.pointerUp(row, { ...touch, clientX: 180, clientY: 40 });
}

describe("LedgerList — swipe actions", () => {
  it("keeps one row open at a time", () => {
    renderList();
    rows().forEach(swipeOpen);
    expect(rows().map((row) => row.style.transform)).toEqual([
      "translateX(0px)",
      "translateX(-160px)",
    ]);
  });
});
