import { describe, expect, it } from "vitest";

import { defaultLedgerTab } from "@/components/ledger-detail/ledger-tab";

describe("defaultLedgerTab (#1346)", () => {
  it.each([
    ["both kinds", { bills: 20, "budgets-goals": 1 }, "budgets-goals"],
    ["only Bills", { bills: 1, "budgets-goals": 0 }, "bills"],
    ["nothing", { bills: 0, "budgets-goals": 0 }, "budgets-goals"],
  ])("with %s", (_name, counts, tab) => {
    expect(defaultLedgerTab(counts)).toBe(tab);
  });
});
