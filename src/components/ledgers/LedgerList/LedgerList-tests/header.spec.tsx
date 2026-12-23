import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEDGERS_PAGE_COPY } from "@/components/ledgers/copy";
import { LedgerList } from "@/components/ledgers/LedgerList";

afterEach(cleanup);

describe("LedgerList — page header", () => {
  it("shows the page description", () => {
    render(
      <LedgerList
        ledgers={[
          {
            id: "ledger-1",
            name: "Rainy Day",
            cashBalance: 120,
            investmentBalance: 30,
          },
        ]}
        hasError={false}
        isLoading={false}
        onNewLedger={vi.fn()}
        onEditLedger={vi.fn().mockResolvedValue(undefined)}
        onDeleteLedger={vi.fn()}
      />,
    );
    expect(screen.getByText(LEDGERS_PAGE_COPY.tagline)).toBeDefined();
  });
});
