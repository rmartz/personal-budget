import { describe, expect, it } from "vitest";

import { accountRowFigures } from "@/components/accounts/AccountsView/account-row-figures";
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

const { balanceUnavailable, noBalance, reserve, staleBalanceNote } =
  ACCOUNTS_PAGE_COPY;
const RESERVE = reserve(formatCurrency(1000));

describe("accountRowFigures", () => {
  it("shows this month's balance and the reserve", () => {
    expect(figures()).toEqual({
      balance: formatCurrency(4257),
      reserve: RESERVE,
      staleNote: undefined,
    });
  });

  it("notes the month of an older balance", () => {
    expect(
      figures({ balances: { a1: { amount: 4257, month: "2026-11" } } }),
    ).toEqual({
      balance: formatCurrency(4257),
      reserve: RESERVE,
      staleNote: staleBalanceNote(formatIsoMonthLong("2026-11")),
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

  it("shows a missing reserve as $0", () => {
    expect(
      figures({ account: { ...ACCOUNT, targetFloat: undefined } }).reserve,
    ).toBe(reserve(formatCurrency(0)));
  });

  it("shows nothing for an Investment account", () => {
    expect(
      figures({
        account: { ...ACCOUNT, tier: ReconciliationAccountTier.Investment },
      }),
    ).toEqual({});
  });
});
