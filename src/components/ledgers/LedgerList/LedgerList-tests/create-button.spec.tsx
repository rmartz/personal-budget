import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGERS_PAGE_COPY } from "@/components/ledgers/copy";
import { LedgerList } from "@/components/ledgers/LedgerList";
import type { Ledger } from "@/lib/types";

afterEach(cleanup);

const LEDGER: Ledger = {
  id: "ledger-1",
  name: "Rainy Day",
  cashBalance: 120,
  investmentBalance: 30,
};

interface ListState {
  hasError?: boolean;
  isLoading?: boolean;
  ledgers?: Ledger[];
  onNewLedger?: () => void;
}

function renderList({
  hasError = false,
  isLoading = false,
  ledgers = [],
  onNewLedger = vi.fn(),
}: ListState) {
  render(
    <LedgerList
      ledgers={ledgers}
      hasError={hasError}
      isLoading={isLoading}
      onNewLedger={onNewLedger}
      onEditLedger={vi.fn().mockResolvedValue(undefined)}
      onDeleteLedger={vi.fn()}
    />,
  );
}

function createButtons() {
  return screen.queryAllByRole("button", {
    name: LEDGERS_PAGE_COPY.newLedgerButton,
  });
}

describe("LedgerList — create button", () => {
  it("sits in the page header beside the title", () => {
    renderList({ ledgers: [LEDGER] });
    const [button] = createButtons();
    const header = screen.getByRole("heading", {
      level: 1,
      name: LEDGERS_PAGE_COPY.title,
    }).parentElement?.parentElement;
    expect(button !== undefined && header?.contains(button)).toBe(true);
  });

  it("is the only create button", () => {
    renderList({ ledgers: [LEDGER] });
    expect(createButtons()).toHaveLength(1);
  });

  it("opens the new ledger dialog", () => {
    const onNewLedger = vi.fn();
    renderList({ ledgers: [LEDGER], onNewLedger });
    fireEvent.click(
      screen.getByRole("button", { name: LEDGERS_PAGE_COPY.newLedgerButton }),
    );
    expect(onNewLedger).toHaveBeenCalledOnce();
  });

  it("is offered when the ledgers failed to load", () => {
    renderList({ hasError: true });
    expect(createButtons()).toHaveLength(1);
  });

  it("is offered while ledgers load", () => {
    renderList({ isLoading: true });
    expect(createButtons()).toHaveLength(1);
  });
});
