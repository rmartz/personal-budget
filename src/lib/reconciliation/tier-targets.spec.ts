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
  typicalAmount: number,
  overrides: Partial<TierExpense> = {},
): TierExpense {
  return { id, name: `Expense ${id}`, typicalAmount, ...overrides };
}

describe("calculateTierTargets — short-term target", () => {
  it("includes the targetFloat of all short-term accounts", () => {
    const result = calculateTierTargets({
      accounts: [
        makeAccount("a1", ReconciliationAccountTier.ShortTerm, 1000),
        makeAccount("a2", ReconciliationAccountTier.ShortTerm, 500),
      ],
      expenseAmounts: {},
      expenses: [],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(1500);
  });

  it("adds everyday expense amounts to the short-term target", () => {
    const result = calculateTierTargets({
      accounts: [makeAccount("a1", ReconciliationAccountTier.ShortTerm, 0)],
      expenseAmounts: { e1: 120, e2: 80 },
      expenses: [makeExpense("e1", 100), makeExpense("e2", 90)],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(200);
  });

  it("falls back to typicalAmount when expenseAmount is undefined for an everyday expense", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenseAmounts: {},
      expenses: [makeExpense("e1", 150)],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(150);
  });

  it("does not include pending card charges in the short-term target", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenseAmounts: { e1: 500 },
      expenses: [makeExpense("e1", 500, { inReserve: true })],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.shortTerm).toBe(0);
  });

  it("treats a missing targetFloat on a short-term account as zero", () => {
    const result = calculateTierTargets({
      accounts: [makeAccount("a1", ReconciliationAccountTier.ShortTerm)],
      expenseAmounts: {},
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
      expenseAmounts: {},
      expenses: [],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.reserve).toBe(5000);
  });

  it("adds pending card charges to the reserve target", () => {
    const result = calculateTierTargets({
      accounts: [makeAccount("a1", ReconciliationAccountTier.Reserve, 0)],
      expenseAmounts: { e1: 800, e2: 400 },
      expenses: [
        makeExpense("e1", 850, { inReserve: true }),
        makeExpense("e2", 420, { inReserve: true }),
      ],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.reserve).toBe(1200);
  });

  it("falls back to typicalAmount when expenseAmount is undefined for a pending card charge", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenseAmounts: {},
      expenses: [makeExpense("e1", 600, { inReserve: true })],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.reserve).toBe(600);
  });

  it("does not include everyday expenses in the reserve target", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenseAmounts: { e1: 120 },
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
      expenseAmounts: {},
      expenses: [],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result.longTerm).toBe(6000);
  });

  it("is the full totalCash when no short-term or reserve accounts or expenses exist", () => {
    const result = calculateTierTargets({
      accounts: [],
      expenseAmounts: {},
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
      expenseAmounts: {},
      expenses: [],
      longTermMinimum,
      totalCash: 1000,
    });
    expect(result.longTerm).toBe(expected);
  });
});

describe("calculateTierTargets — expenses charged to a card", () => {
  it("adds nothing to any target, even when an amount is entered", () => {
    const result = calculateTierTargets({
      accounts: [
        makeAccount("a1", ReconciliationAccountTier.ShortTerm, 1000),
        makeAccount("a2", ReconciliationAccountTier.Reserve, 2000),
      ],
      expenseAmounts: { e1: 300 },
      expenses: [
        makeExpense("e1", 250, { cardId: "rewards" }),
        makeExpense("e2", 75, { cardId: "rewards" }),
      ],
      longTermMinimum: 0,
      totalCash: 10000,
    });
    expect(result).toEqual({ longTerm: 7000, reserve: 2000, shortTerm: 1000 });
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
