import { cleanup, fireEvent, render } from "@testing-library/react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { LedgerList } from "@/components/ledgers/LedgerList";

// happy-dom lays nothing out, so give the swipe actions their width.
const offsetWidth = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "offsetWidth",
);
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute("data-swipe-actions") ? 160 : 0;
    },
  });
});
afterAll(() => {
  if (offsetWidth) {
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", offsetWidth);
  }
});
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
