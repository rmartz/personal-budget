import { describe, expect, it } from "vitest";

import { defaultLedgerTab } from "@/components/ledger-detail/ledger-tab";

describe("defaultLedgerTab (#1346, #1446)", () => {
  it.each([
    ["every kind", { bills: 20, budgets: 1, goals: 5 }, "budgets"],
    ["no Budgets", { bills: 20, budgets: 0, goals: 1 }, "goals"],
    ["only Bills", { bills: 1, budgets: 0, goals: 0 }, "bills"],
    ["nothing", { bills: 0, budgets: 0, goals: 0 }, "budgets"],
  ])("with %s", (_name, counts, tab) => {
    expect(defaultLedgerTab(counts)).toBe(tab);
  });
});
