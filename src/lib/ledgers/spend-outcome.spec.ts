import { describe, expect, it } from "vitest";

import { spendOutcome } from "@/lib/ledgers/spend-outcome";

describe("spendOutcome", () => {
  it("draws nothing extra when cash covers the spend", () => {
    expect(
      spendOutcome({ amount: 30, cashBalance: 80, investmentBalance: 50 }),
    ).toEqual({ belowZero: 0, budgetOver: 0, fromInvested: 0 });
  });

  it("takes what cash can't cover from the invested share", () => {
    expect(
      spendOutcome({ amount: 120, cashBalance: 80, investmentBalance: 50 })
        .fromInvested,
    ).toBe(40);
  });

  it("leaves the Ledger above zero while the invested share covers the rest", () => {
    expect(
      spendOutcome({ amount: 120, cashBalance: 80, investmentBalance: 50 })
        .belowZero,
    ).toBe(0);
  });

  it("says how far below zero cash ends once both run out", () => {
    expect(
      spendOutcome({ amount: 170, cashBalance: 80, investmentBalance: 50 })
        .belowZero,
    ).toBe(40);
  });

  it("counts cash that is already below zero", () => {
    expect(
      spendOutcome({ amount: 15, cashBalance: -25, investmentBalance: 0 })
        .belowZero,
    ).toBe(40);
  });

  it("doesn't warn of below zero when the invested share covers a spend on negative cash", () => {
    expect(
      spendOutcome({ amount: 15, cashBalance: -25, investmentBalance: 60 })
        .belowZero,
    ).toBe(0);
  });

  it("draws no invested share that is below zero", () => {
    expect(
      spendOutcome({ amount: 100, cashBalance: 70, investmentBalance: -10 })
        .fromInvested,
    ).toBe(0);
  });

  it("says how far over its Budget the spend goes", () => {
    expect(
      spendOutcome({
        amount: 550,
        budgetAvailable: 400,
        cashBalance: 900,
        investmentBalance: 0,
      }).budgetOver,
    ).toBe(150);
  });

  it("adds a Budget's existing overspend", () => {
    expect(
      spendOutcome({
        amount: 10,
        budgetAvailable: -150,
        cashBalance: 900,
        investmentBalance: 0,
      }).budgetOver,
    ).toBe(160);
  });

  it("is never over without a Budget", () => {
    expect(
      spendOutcome({ amount: 550, cashBalance: 900, investmentBalance: 0 })
        .budgetOver,
    ).toBe(0);
  });

  it("spends nothing for a blank amount", () => {
    expect(
      spendOutcome({
        amount: NaN,
        budgetAvailable: -5,
        cashBalance: -25,
        investmentBalance: 0,
      }),
    ).toEqual({ belowZero: 0, budgetOver: 0, fromInvested: 0 });
  });

  it("works in whole cents", () => {
    expect(
      spendOutcome({ amount: 0.3, cashBalance: 0.1, investmentBalance: 0.2 })
        .belowZero,
    ).toBe(0);
  });
});
