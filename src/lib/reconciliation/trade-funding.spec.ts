import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  accountBuyFunding,
  buyFunding,
  transfersNeedSale,
} from "@/lib/reconciliation/trade-funding";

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
  it("counts a buy recorded since Long-term was entered (#1210)", () => {
    expect(
      buyFunding({
        cashBalances: { longTerm: 600, reserve: 3000, shortTerm: 2000 },
        recommendedInvestment: 600,
        recordedSettlements: [{ accountId: "mm", amount: 100 }],
        tierTransfers: [],
      }),
    ).toBe("short");
  });

  it("is covered when Long-term holds exactly the buy", () => {
    expect(fundingWith(600)).toBe("covered");
  });

  it("needs the transfers when together they reach the buy", () => {
    expect(fundingWith(100, [300, 200])).toBe("afterTransfers");
  });

  it("is short when the transfers don't reach the buy", () => {
    expect(fundingWith(100, [499.99])).toBe("shortAfterTransfers");
  });

  it("is short when nothing can be moved", () => {
    expect(fundingWith(0)).toBe("short");
  });

  it("counts an overdrawn Long-term against the transfers", () => {
    expect(fundingWith(-50, [600])).toBe("shortAfterTransfers");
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

describe("transfersNeedSale", () => {
  it.each([
    ["more than Long-term holds", 100, [400, 200], true],
    ["exactly what Long-term holds", 600, [400, 200], false],
    ["less than a cent more than Long-term holds", 0.3, [0.1, 0.2], false],
    ["nothing while Long-term is overdrawn", -50, [], false],
  ])("moving %s", (_name, longTerm, amounts, expected) => {
    expect(
      transfersNeedSale({
        cashBalances: { longTerm, reserve: 0, shortTerm: 0 },
        tierTransfers: amounts.map((amount) => ({
          amount,
          from: LongTerm,
          to: ShortTerm,
        })),
      }),
    ).toBe(expected);
  });

  it("counts a sale recorded since Long-term was entered (#1210)", () => {
    expect(
      transfersNeedSale({
        cashBalances: { longTerm: 100, reserve: 0, shortTerm: 0 },
        recordedSettlements: [{ accountId: "mm", amount: -500 }],
        tierTransfers: [{ amount: 600, from: LongTerm, to: ShortTerm }],
      }),
    ).toBe(false);
  });

  it("ignores transfers from other tiers", () => {
    expect(
      transfersNeedSale({
        cashBalances: { longTerm: 0, reserve: 500, shortTerm: 0 },
        tierTransfers: [{ amount: 500, from: Reserve, to: ShortTerm }],
      }),
    ).toBe(false);
  });
});

describe("accountBuyFunding", () => {
  const into = (amount: number) => ({
    amount,
    fromAccountId: "hub",
    toAccountId: "thrift",
  });

  it("is covered when the account holds its part", () => {
    expect(
      accountBuyFunding({
        accountId: "thrift",
        amount: 200,
        balance: 200,
        transfers: [],
      }),
    ).toBe("covered");
  });

  it("is covered after the transfers into the account", () => {
    expect(
      accountBuyFunding({
        accountId: "thrift",
        amount: 200,
        balance: 50,
        transfers: [into(150)],
      }),
    ).toBe("afterTransfers");
  });

  it("is short when nothing moves into the account", () => {
    expect(
      accountBuyFunding({
        accountId: "thrift",
        amount: 200,
        balance: 50,
        transfers: [{ amount: 500, fromAccountId: "hub", toAccountId: "mm" }],
      }),
    ).toBe("short");
  });

  it("is short even after too small a transfer", () => {
    expect(
      accountBuyFunding({
        accountId: "thrift",
        amount: 200,
        balance: 50,
        transfers: [into(100)],
      }),
    ).toBe("shortAfterTransfers");
  });
});
