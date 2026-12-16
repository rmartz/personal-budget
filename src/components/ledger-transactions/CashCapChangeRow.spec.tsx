import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CashCapChangeRow } from "@/components/ledger-transactions/CashCapChangeRow";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import type { CashCapChange } from "@/lib/ledgers/cash-cap";

function renderRow(change: CashCapChange) {
  render(
    <table>
      <tbody>
        <CashCapChangeRow change={change} columnCount={6} />
      </tbody>
    </table>,
  );
}

afterEach(cleanup);

describe("CashCapChangeRow", () => {
  it("names the new cap when one cap replaces another", () => {
    renderRow({ day: "2026-03-05", cashCap: 2000, previousCashCap: 250 });
    expect(
      screen.getByText(
        LEDGER_TRANSACTION_LIST_COPY.cashCapChanged("$2,000.00"),
      ),
    ).toBeDefined();
  });

  it("says a cap was set when the ledger had none", () => {
    renderRow({ day: "2026-03-05", cashCap: 300, previousCashCap: undefined });
    expect(
      screen.getByText(LEDGER_TRANSACTION_LIST_COPY.cashCapSet("$300.00")),
    ).toBeDefined();
  });

  it("says the cap was removed", () => {
    renderRow({ day: "2026-03-05", cashCap: undefined, previousCashCap: 300 });
    expect(
      screen.getByText(LEDGER_TRANSACTION_LIST_COPY.cashCapRemoved),
    ).toBeDefined();
  });

  it("shows the day the change takes effect", () => {
    renderRow({ day: "2026-03-05", cashCap: 2000, previousCashCap: 250 });
    expect(screen.getByText("Mar 5, 2026")).toBeDefined();
  });

  it("spans every column", () => {
    renderRow({ day: "2026-03-05", cashCap: 2000, previousCashCap: 250 });
    expect(screen.getByRole("cell").getAttribute("colspan")).toBe("6");
  });
});
