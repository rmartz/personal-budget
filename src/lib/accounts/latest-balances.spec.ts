import { describe, expect, it } from "vitest";

import {
  latestAccountBalances,
  latestCardBalances,
} from "@/lib/accounts/latest-balances";

describe("latestAccountBalances", () => {
  it("takes each account's balance from its latest month", () => {
    expect(
      latestAccountBalances([
        { accountBalances: { a1: 100, a2: 7 }, month: "2026-10" },
        { accountBalances: { a1: 250 }, month: "2026-11" },
      ]),
    ).toEqual({
      a1: { amount: 250, month: "2026-11" },
      a2: { amount: 7, month: "2026-10" },
    });
  });

  it("doesn't depend on the order the months come in", () => {
    expect(
      latestAccountBalances([
        { accountBalances: { a1: 250 }, month: "2026-11" },
        { accountBalances: { a1: 100 }, month: "2026-10" },
      ]),
    ).toEqual({ a1: { amount: 250, month: "2026-11" } });
  });

  it("keeps a balance of 0", () => {
    expect(
      latestAccountBalances([{ accountBalances: { a1: 0 }, month: "2026-12" }]),
    ).toEqual({ a1: { amount: 0, month: "2026-12" } });
  });

  it("has no entry for an account with no balance", () => {
    expect(
      latestAccountBalances([{ accountBalances: {}, month: "2026-12" }]),
    ).toEqual({});
  });
});

describe("latestCardBalances", () => {
  it("takes each figure from the latest month that has it", () => {
    expect(
      latestCardBalances([
        { cardBalances: { c1: { statementBalance: 300 } }, month: "2026-10" },
        { cardBalances: { c1: { totalBalance: 720 } }, month: "2026-11" },
      ]),
    ).toEqual({
      c1: {
        statementBalance: { amount: 300, month: "2026-10" },
        totalBalance: { amount: 720, month: "2026-11" },
      },
    });
  });

  it("counts a blank total as that month's statement balance", () => {
    expect(
      latestCardBalances([
        {
          cardBalances: { c1: { statementBalance: 300, totalBalance: 450 } },
          month: "2026-10",
        },
        { cardBalances: { c1: { statementBalance: 520 } }, month: "2026-11" },
      ])["c1"]?.totalBalance,
    ).toEqual({ amount: 520, month: "2026-11" });
  });

  it("keeps a later figure over an earlier month listed after it", () => {
    expect(
      latestCardBalances([
        { cardBalances: { c1: { statementBalance: 610 } }, month: "2026-12" },
        { cardBalances: { c1: { statementBalance: 90 } }, month: "2026-09" },
      ])["c1"]?.statementBalance,
    ).toEqual({ amount: 610, month: "2026-12" });
  });

  it("leaves out a card with no figure entered", () => {
    expect(
      latestCardBalances([{ cardBalances: { c1: {} }, month: "2026-12" }]),
    ).toEqual({});
  });
});
