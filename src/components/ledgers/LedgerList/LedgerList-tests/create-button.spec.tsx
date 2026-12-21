import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADVANCED_LEDGER_OPTIONS_COPY } from "@/components/ledgers/AdvancedLedgerOptions";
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
}

function renderCreateButtons({
  hasError = false,
  isLoading = false,
  ledgers = [],
}: ListState) {
  render(
    <LedgerList
      ledgers={ledgers}
      hasError={hasError}
      isLoading={isLoading}
      onNewLedger={vi.fn()}
      onEditLedger={vi.fn().mockResolvedValue(undefined)}
      onDeleteLedger={vi.fn()}
    />,
  );
  return screen.queryAllByText(ADVANCED_LEDGER_OPTIONS_COPY.addLedgerButton);
}

describe("LedgerList — create button", () => {
  it("is only in the Advanced section", () => {
    const sections = renderCreateButtons({ ledgers: [LEDGER] }).map(
      (button) =>
        button.closest("details")?.querySelector("summary")?.textContent,
    );
    expect(sections).toEqual([ADVANCED_LEDGER_OPTIONS_COPY.title]);
  });

  it("is offered when there are no ledgers to show", () => {
    expect(renderCreateButtons({ ledgers: [] })).toHaveLength(1);
  });

  it("is offered when the ledgers failed to load", () => {
    expect(renderCreateButtons({ hasError: true })).toHaveLength(1);
  });

  it("is hidden while ledgers load", () => {
    expect(renderCreateButtons({ isLoading: true })).toEqual([]);
  });
});
