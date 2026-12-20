import { describe, expect, it } from "vitest";

import { accountRowFigures } from "@/components/accounts/AccountsView/account-row-figures";
import { ACCOUNTS_PAGE_COPY } from "@/components/accounts/copy";
import { formatIsoMonthShort } from "@/lib/dates";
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

const { balanceInMonth, balanceUnavailable, noBalance, reserve } =
  ACCOUNTS_PAGE_COPY;
const RESERVE = reserve(formatCurrency(1000));

describe("accountRowFigures", () => {
  it("shows this month's balance and the reserve", () => {
    expect(figures()).toBe(`${formatCurrency(4257)} ${RESERVE}`);
  });

  it("names the month of an older balance", () => {
    expect(
      figures({ balances: { a1: { amount: 4257, month: "2026-11" } } }),
    ).toBe(
      `${balanceInMonth(formatCurrency(4257), formatIsoMonthShort("2026-11"))} ${RESERVE}`,
    );
  });

  it("says when there is no balance yet", () => {
    expect(figures({ balances: {} })).toBe(`${noBalance} ${RESERVE}`);
  });

  it("shows only the reserve while the balances aren't loaded", () => {
    expect(figures({ balances: undefined })).toBe(RESERVE);
  });

  it("says when the balances couldn't load", () => {
    expect(figures({ balances: "unavailable" })).toBe(
      `${balanceUnavailable} ${RESERVE}`,
    );
  });

  it("shows a negative balance with a minus sign", () => {
    expect(
      figures({ balances: { a1: { amount: -45.67, month: "2026-12" } } }),
    ).toBe(`\u2212$45.67 ${RESERVE}`);
  });

  it("shows a missing reserve as $0", () => {
    expect(figures({ account: { ...ACCOUNT, targetFloat: undefined } })).toBe(
      `${formatCurrency(4257)} ${reserve(formatCurrency(0))}`,
    );
  });

  it("shows nothing for an Investment account", () => {
    expect(
      figures({
        account: { ...ACCOUNT, tier: ReconciliationAccountTier.Investment },
      }),
    ).toBe("");
  });
});
