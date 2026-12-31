import { describe, expect, it } from "vitest";

import {
  makeClosedMonth,
  makeReconciliation,
} from "@/lib/reconciliation/fixtures";
import { pastMonthValues } from "@/lib/reconciliation/past-month-values";

const open = makeReconciliation({
  cardBalances: {
    blank: { totalBalance: 90 },
    rewards: { statementBalance: 410, totalBalance: 520 },
  },
});

describe("pastMonthValues", () => {
  it("has nothing without a stored month", () => {
    expect(pastMonthValues(null)).toEqual({
      statementBalances: {},
    });
  });

  it("reads an open month's entered statement balances", () => {
    expect(pastMonthValues(open).statementBalances).toEqual({ rewards: 410 });
  });

  const closedMonth = makeReconciliation({
    cardBalances: { rewards: { statementBalance: 1 } },
    closed: makeClosedMonth({
      cards: [{ id: "rewards", name: "Rewards Card", statementBalance: 365 }],
    }),
  });

  it("reads a closed month's statement balances from its snapshot", () => {
    expect(pastMonthValues(closedMonth).statementBalances).toEqual({
      rewards: 365,
    });
  });

  it("reads a month whose snapshot can't be read from its stored inputs", () => {
    const unreadable = makeReconciliation({
      closedUnreadable: true,
      cardBalances: { rewards: { statementBalance: 141 } },
    });
    expect(pastMonthValues(unreadable).statementBalances).toEqual({
      rewards: 141,
    });
  });
});
