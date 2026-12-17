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
  expenseAmounts: { electric: 118 },
});

describe("pastMonthValues", () => {
  it("has nothing without a stored month", () => {
    expect(pastMonthValues(null)).toEqual({
      expenseAmounts: {},
      statementBalances: {},
    });
  });

  it("reads an open month's entered bill amounts", () => {
    expect(pastMonthValues(open).expenseAmounts).toEqual({ electric: 118 });
  });

  it("reads an open month's entered statement balances", () => {
    expect(pastMonthValues(open).statementBalances).toEqual({ rewards: 410 });
  });

  it("reads a closed month's bills from its snapshot, leaving out estimates", () => {
    const closed = makeReconciliation({
      closed: makeClosedMonth(),
      expenseAmounts: { rent: 1 },
    });
    expect(pastMonthValues(closed).expenseAmounts).toEqual({ rent: 1900 });
  });

  it("reads a closed month's statement balances from its snapshot", () => {
    const closed = makeReconciliation({
      cardBalances: { "card-a": { statementBalance: 1 } },
      closed: makeClosedMonth(),
    });
    expect(pastMonthValues(closed).statementBalances).toEqual({
      "card-a": 480,
    });
  });
});
