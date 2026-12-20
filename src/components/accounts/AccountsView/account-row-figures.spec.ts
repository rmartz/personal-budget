import { describe, expect, it } from "vitest";

import { accountRowFigures } from "@/components/accounts/AccountsView/account-row-figures";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const ACCOUNT = {
  id: "a1",
  name: "Checking",
  targetFloat: 1000,
  tier: ReconciliationAccountTier.ShortTerm,
};

function figures(
  overrides: Partial<Parameters<typeof accountRowFigures>[0]> = {},
) {
  return accountRowFigures({
    account: ACCOUNT,
    balances: { a1: { amount: 4257, month: "2026-12" } },
    currentMonth: "2026-12",
    ...overrides,
  });
}

describe("accountRowFigures", () => {
  it("shows this month's balance and the reserve", () => {
    expect(figures()).toBe("$4,257.00 ($1,000.00 reserve)");
  });

  it("names the month of an older balance", () => {
    expect(
      figures({ balances: { a1: { amount: 4257, month: "2026-11" } } }),
    ).toBe("$4,257.00 in Nov 2026 ($1,000.00 reserve)");
  });

  it("says when there is no balance yet", () => {
    expect(figures({ balances: {} })).toBe(
      "No balance yet ($1,000.00 reserve)",
    );
  });

  it("shows only the reserve while the balances aren't loaded", () => {
    expect(figures({ balances: undefined })).toBe("($1,000.00 reserve)");
  });

  it("shows a negative balance with a minus sign", () => {
    expect(
      figures({ balances: { a1: { amount: -45.67, month: "2026-12" } } }),
    ).toBe("\u2212$45.67 ($1,000.00 reserve)");
  });

  it("shows a missing reserve as $0", () => {
    expect(figures({ account: { ...ACCOUNT, targetFloat: undefined } })).toBe(
      "$4,257.00 ($0.00 reserve)",
    );
  });

  it("shows no reserve for an Investment account", () => {
    expect(
      figures({
        account: { ...ACCOUNT, tier: ReconciliationAccountTier.Investment },
      }),
    ).toBe("$4,257.00");
  });
});
