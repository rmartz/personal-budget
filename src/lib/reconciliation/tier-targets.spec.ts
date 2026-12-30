import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";
import {
  calculateLongTermMinimum,
  calculateTierTargets,
  type TierExpense,
} from "@/lib/reconciliation/tier-targets";

function makeAccount(
  id: string,
  tier: ReconciliationAccountTier,
  targetFloat?: number,
) {
  return { id, name: `Account ${id}`, tier, targetFloat };
}

function makeExpense(
  id: string,
  amount: number,
  overrides: Partial<TierExpense> = {},
): TierExpense {
  return { id, name: `Expense ${id}`, amount, ...overrides };
}

describe("calculateTierTargets — short-term target", () => {
  it("includes the targetFloat of all short-term accounts", () => {
    const result = calculateTierTargets({
      accounts: [
        makeAccount("a1", ReconciliationAccountTier.ShortTerm, 1000),
        makeAccount("a2", ReconciliationAccountTier.ShortTerm, 500),
      ],
      expenses: [],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(1500);
  });

  it("adds everyday expense amounts to the short-term target", () => {
    const result = calculateTierTargets({
      accounts: [makeAccount("a1", ReconciliationAccountTier.ShortTerm, 0)],
      expenses: [makeExpense("e1", 120), makeExpense("e2", 80)],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(200);
  });

  it("does not include pending card charges in the short-term target", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenses: [makeExpense("e1", 500, { inReserve: true })],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(0);
  });

  it("treats a missing targetFloat on a short-term account as zero", () => {
    const result = calculateTierTargets({
      accounts: [makeAccount("a1", ReconciliationAccountTier.ShortTerm)],
      expenses: [],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(0);
  });
});

describe("calculateTierTargets — reserve target", () => {
  it("includes the targetFloat of all reserve accounts", () => {
    const result = calculateTierTargets({
      accounts: [
        makeAccount("a1", ReconciliationAccountTier.Reserve, 3000),
        makeAccount("a2", ReconciliationAccountTier.Reserve, 2000),
      ],
      expenses: [],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.reserve).toBe(5000);
  });

  it("adds pending card charges to the reserve target", () => {
    const result = calculateTierTargets({
      accounts: [makeAccount("a1", ReconciliationAccountTier.Reserve, 0)],
      expenses: [
        makeExpense("e1", 800, { inReserve: true }),
        makeExpense("e2", 400, { inReserve: true }),
      ],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.reserve).toBe(1200);
  });

  it("does not include everyday expenses in the reserve target", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenses: [makeExpense("e1", 120)],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.reserve).toBe(0);
  });
});

describe("calculateTierTargets — long-term target", () => {
  it("is totalCash minus short-term and reserve targets", () => {
    const result = calculateTierTargets({
      accounts: [
        makeAccount("a1", ReconciliationAccountTier.ShortTerm, 1000),
        makeAccount("a2", ReconciliationAccountTier.Reserve, 3000),
      ],
      expenses: [],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.longTerm).toBe(6000);
  });

  it("is the full totalCash when no short-term or reserve accounts or expenses exist", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenses: [],
      longTermMinimum: 0,
      totalCash: 5000,
    });
    expect(result.longTerm).toBe(5000);
  });
});

describe("calculateTierTargets — not enough cash", () => {
  it.each([
    ["is zero when the other targets take all the cash", 0, 0],
    ["never goes below its minimum", 250, 250],
  ])("long-term %s", (_name, longTermMinimum, expected) => {
    const result = calculateTierTargets({
      accounts: [makeAccount("a1", ReconciliationAccountTier.ShortTerm, 2000)],
      expenses: [],
      longTermMinimum,
      totalCash: 1000,
    });
    expect(result.longTerm).toBe(expected);
  });
});

describe("calculateLongTermMinimum", () => {
  it("adds long-term floats to the ledgers' cash, counting a missing one as zero", () => {
    expect(
      calculateLongTermMinimum(
        [
          makeAccount("a1", ReconciliationAccountTier.LongTerm, 700),
          makeAccount("a2", ReconciliationAccountTier.LongTerm),
          makeAccount("a3", ReconciliationAccountTier.Reserve, 3000),
        ],
        250,
      ),
    ).toBe(950);
  });
});
