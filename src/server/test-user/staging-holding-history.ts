/**
 * The active user's holding history (#1080), dated from `now`: the values
 * entered with last month's and the closed month's balances, and a few trades
 * since. Part of `buildProfiles` (staging-profiles.ts): Node runs this file
 * directly, so keep it free of imports and of non-erasable TypeScript.
 *
 * This month's holdings are still blank on Reconcile, so each counts at its
 * estimate: last month's value plus this month's trades (US Stocks $6,900 +
 * $300 bought = $7,200; Bonds $4,600 − $150 sold = $4,450). Last month's buy
 * is dated before its value, which is taken to include it.
 */
export function buildHoldingHistory(now: Date) {
  const monthOf = (offset: number) => {
    const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return `${String(first.getFullYear())}-${String(first.getMonth() + 1).padStart(2, "0")}`;
  };
  const thisMonth = monthOf(0);
  const lastMonth = monthOf(-1);
  const closedMonth = monthOf(-2);
  const value = (date: string, holdingId: string, amount: number) =>
    [
      `${date}_${holdingId}`,
      { date, holdingId, recordedAt: `${date}T12:00:00.000Z`, value: amount },
    ] as const;
  return {
    holdingValues: Object.fromEntries([
      value(`${closedMonth}-27`, "bonds", 4400),
      value(`${closedMonth}-27`, "us-stocks", 6500),
      value(`${lastMonth}-28`, "bonds", 4600),
      value(`${lastMonth}-28`, "us-stocks", 6900),
    ]),
    investmentTrades: {
      "trade-1": {
        amount: 250,
        createdAt: `${lastMonth}-10T12:00:00.000Z`,
        date: `${lastMonth}-10`,
        holdingId: "us-stocks",
        kind: "buy",
      },
      "trade-2": {
        amount: 300,
        createdAt: `${thisMonth}-01T12:00:00.000Z`,
        date: `${thisMonth}-01`,
        holdingId: "us-stocks",
        kind: "buy",
      },
      "trade-3": {
        amount: 150,
        createdAt: `${thisMonth}-01T12:05:00.000Z`,
        date: `${thisMonth}-01`,
        holdingId: "bonds",
        kind: "sell",
      },
    },
  };
}
