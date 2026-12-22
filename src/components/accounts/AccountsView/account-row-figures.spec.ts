import { describe, expect, it } from "vitest";

import {
  accountRowFigures,
  balanceFreshness,
} from "@/components/accounts/AccountsView/account-row-figures";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { formatIsoMonthLong } from "@/lib/dates";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";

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

const {
  balanceUnavailable,
  noBalance,
  recentBalanceNote,
  reserve,
  staleBalanceNote,
} = ACCOUNTS_PAGE_COPY;
const RESERVE = reserve(formatCurrency(1000));

describe("accountRowFigures", () => {
  it("shows this month's balance and the reserve", () => {
    expect(figures()).toEqual({
      balance: formatCurrency(4257),
      balanceNote: undefined,
      reserve: RESERVE,
    });
  });

  it("notes last month's balance as recent, naming both months", () => {
    expect(
      figures({ balances: { a1: { amount: 4257, month: "2026-11" } } })
        .balanceNote,
    ).toEqual({
      freshness: "recent",
      text: recentBalanceNote,
    });
  });

  it("notes an older balance as stale, naming its month and year", () => {
    expect(
      figures({ balances: { a1: { amount: 4257, month: "2026-10" } } })
        .balanceNote,
    ).toEqual({
      freshness: "stale",
      text: staleBalanceNote(formatIsoMonthLong("2026-10")),
    });
  });

  it("says when there is no balance yet", () => {
    expect(figures({ balances: {} })).toEqual({
      balance: noBalance,
      reserve: RESERVE,
    });
  });

  it("shows only the reserve while the balances aren't loaded", () => {
    expect(figures({ balances: undefined })).toEqual({ reserve: RESERVE });
  });

  it("says when the balances couldn't load", () => {
    expect(figures({ balances: "unavailable" })).toEqual({
      balance: balanceUnavailable,
      reserve: RESERVE,
    });
  });

  it("shows a negative balance with a minus sign", () => {
    expect(
      figures({ balances: { a1: { amount: -45.67, month: "2026-12" } } })
        .balance,
    ).toBe("\u2212$45.67");
  });

  it("leaves out a reserve that was never set", () => {
    expect(
      figures({ account: { ...ACCOUNT, targetFloat: undefined } }).reserve,
    ).toBeUndefined();
  });

  it("leaves out a $0 reserve", () => {
    expect(
      figures({ account: { ...ACCOUNT, targetFloat: 0 } }).reserve,
    ).toBeUndefined();
  });

  it("shows nothing for an Investment account", () => {
    expect(
      figures({
        account: { ...ACCOUNT, tier: ReconciliationAccountTier.Investment },
      }),
    ).toEqual({});
  });
});

describe("balanceFreshness", () => {
  it("is fresh for the current month", () => {
    expect(balanceFreshness("2026-12", "2026-12")).toBe("fresh");
  });

  it("is fresh for a month after the current one", () => {
    expect(balanceFreshness("2027-01", "2026-12")).toBe("fresh");
  });

  it("is recent for the previous month", () => {
    expect(balanceFreshness("2026-11", "2026-12")).toBe("recent");
  });

  it("is recent for December in January", () => {
    expect(balanceFreshness("2026-12", "2027-01")).toBe("recent");
  });

  it("is stale two months back", () => {
    expect(balanceFreshness("2026-10", "2026-12")).toBe("stale");
  });

  it("is stale for November in January", () => {
    expect(balanceFreshness("2026-11", "2027-01")).toBe("stale");
  });

  it("is stale for the same month a year earlier", () => {
    expect(balanceFreshness("2025-12", "2026-12")).toBe("stale");
  });
});
