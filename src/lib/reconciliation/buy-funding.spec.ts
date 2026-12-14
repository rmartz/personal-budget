import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

import { buyFunding } from "./buy-funding";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

function fundingWith(longTerm: number, transfersIn: number[] = []) {
  return buyFunding({
    cashBalances: { longTerm, reserve: 3000, shortTerm: 2000 },
    recommendedInvestment: 600,
    tierTransfers: transfersIn.map((amount) => ({
      amount,
      from: Reserve,
      to: LongTerm,
    })),
  });
}

describe("buyFunding", () => {
  it("is covered when Long-term holds exactly the buy", () => {
    expect(fundingWith(600)).toBe("covered");
  });

  it("needs the transfers when together they reach the buy", () => {
    expect(fundingWith(100, [300, 200])).toBe("afterTransfers");
  });

  it("is short when the transfers don't reach the buy", () => {
    expect(fundingWith(100, [499.99])).toBe("short");
  });

  it("is short when nothing can be moved", () => {
    expect(fundingWith(0)).toBe("short");
  });

  it("counts an overdrawn Long-term against the transfers", () => {
    expect(fundingWith(-50, [600])).toBe("short");
  });

  it("ignores transfers between other tiers", () => {
    expect(
      buyFunding({
        cashBalances: { longTerm: 0, reserve: 3000, shortTerm: 2000 },
        recommendedInvestment: 600,
        tierTransfers: [{ amount: 600, from: ShortTerm, to: Reserve }],
      }),
    ).toBe("short");
  });

  it("ignores less than a cent", () => {
    expect(fundingWith(0.1, [0.2, 599.7])).toBe("afterTransfers");
  });
});
