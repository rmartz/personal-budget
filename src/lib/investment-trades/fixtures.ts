import type { HoldingValue } from "@/lib/firebase/schema/holding-values";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";

export function makeInvestmentTrade(
  overrides: Partial<InvestmentTrade> = {},
): InvestmentTrade {
  return {
    amount: 500,
    createdAt: new Date("2026-12-10T15:00:00Z"),
    date: "2026-12-10",
    holdingId: "acct-stocks",
    id: "trade-1",
    kind: "buy",
    ...overrides,
  };
}

export function makeHoldingValue(
  overrides: Partial<HoldingValue> = {},
): HoldingValue {
  return {
    date: "2026-12-01",
    holdingId: "acct-stocks",
    id: "2026-12-01_acct-stocks",
    recordedAt: new Date("2026-12-01T15:00:00Z"),
    value: 10000,
    ...overrides,
  };
}
