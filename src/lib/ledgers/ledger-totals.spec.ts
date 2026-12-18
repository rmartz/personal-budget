import { describe, expect, it } from "vitest";

import { totalLedgerBalance } from "@/lib/ledgers/ledger-totals";

describe("totalLedgerBalance", () => {
  it("adds every ledger's cash and investment balances", () => {
    expect(
      totalLedgerBalance([
        { cashBalance: 100, investmentBalance: 50 },
        { cashBalance: 20, investmentBalance: 5 },
      ]),
    ).toBe(175);
  });

  it("takes an overspent ledger's negative cash off the total", () => {
    expect(
      totalLedgerBalance([
        { cashBalance: 100, investmentBalance: 0 },
        { cashBalance: -30, investmentBalance: 0 },
      ]),
    ).toBe(70);
  });
});
