import { describe, expect, it } from "vitest";

import { tradeSettlements } from "@/lib/reconciliation/trade-settlements";

const accounts = [{ id: "thrift" }, { id: "mm" }];

describe("tradeSettlements", () => {
  it("settles each share through its own account", () => {
    expect(
      tradeSettlements({
        accounts,
        defaultAccountId: "mm",
        shares: [
          { amount: 400, settlementAccountId: "mm" },
          { amount: 200, settlementAccountId: "thrift" },
        ],
        total: 600,
      }),
    ).toEqual([
      { accountId: "thrift", amount: 200 },
      { accountId: "mm", amount: 400 },
    ]);
  });

  it("settles a share with no account through the default", () => {
    expect(
      tradeSettlements({
        accounts,
        defaultAccountId: "mm",
        shares: [{ amount: 250 }, { amount: 50, settlementAccountId: "mm" }],
        total: 300,
      }),
    ).toEqual([{ accountId: "mm", amount: 300 }]);
  });

  it("settles a share naming a deleted account through the default", () => {
    expect(
      tradeSettlements({
        accounts,
        defaultAccountId: "mm",
        shares: [{ amount: 100, settlementAccountId: "gone" }],
        total: 100,
      }),
    ).toEqual([{ accountId: "mm", amount: 100 }]);
  });

  it("puts a cent of rounding on the largest part, not the default", () => {
    expect(
      tradeSettlements({
        accounts,
        defaultAccountId: "mm",
        shares: [
          { amount: 100.005, settlementAccountId: "thrift" },
          { amount: 50.005, settlementAccountId: "thrift" },
        ],
        total: 150,
      }),
    ).toEqual([{ accountId: "thrift", amount: 150 }]);
  });

  it("rounds each account's part once", () => {
    expect(
      tradeSettlements({
        accounts,
        defaultAccountId: "mm",
        shares: [
          { amount: 100 / 3, settlementAccountId: "thrift" },
          { amount: 200 / 3, settlementAccountId: "mm" },
        ],
        total: 100,
      }),
    ).toEqual([
      { accountId: "thrift", amount: 33.33 },
      { accountId: "mm", amount: 66.67 },
    ]);
  });

  it("settles a sale with no shares through the default", () => {
    expect(
      tradeSettlements({
        accounts,
        defaultAccountId: "mm",
        shares: [],
        total: -500,
      }),
    ).toEqual([{ accountId: "mm", amount: -500 }]);
  });

  it("settles nothing when there is no trade", () => {
    expect(
      tradeSettlements({
        accounts,
        defaultAccountId: "mm",
        shares: [],
        total: 0,
      }),
    ).toEqual([]);
  });
});
