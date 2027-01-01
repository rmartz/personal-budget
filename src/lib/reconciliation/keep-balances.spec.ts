import { describe, expect, it } from "vitest";

import {
  type BalancePool,
  keepBalances,
  type PoolMember,
} from "@/lib/reconciliation/keep-balances";

function member(accountId: string, balance: number, floor = 0): PoolMember {
  return { accountId, balance, floor, name: accountId };
}

function keep(pool: BalancePool) {
  return Object.fromEntries(keepBalances([pool]));
}

describe("keepBalances", () => {
  it("keeps every balance when the pool holds its target", () => {
    expect(
      keep({
        anchorId: "a",
        members: [member("a", 300), member("b", 700)],
        target: 1000,
      }),
    ).toEqual({ a: 300, b: 700 });
  });

  it("puts a shortfall on the anchor", () => {
    expect(
      keep({
        anchorId: "a",
        members: [member("a", 300), member("b", 700)],
        target: 1500,
      }),
    ).toEqual({ a: 800, b: 700 });
  });

  it("raises an account below its floor and takes it from the largest balance", () => {
    expect(
      keep({
        anchorId: "a",
        members: [member("a", 900), member("b", 100, 400)],
        target: 1000,
      }),
    ).toEqual({ a: 600, b: 400 });
  });

  it("gives an excess from the largest balance first", () => {
    expect(
      keep({
        anchorId: "a",
        members: [member("a", 300), member("b", 700)],
        target: 600,
      }),
    ).toEqual({ a: 300, b: 300 });
  });

  it("moves on to the next balance once one reaches its floor", () => {
    expect(
      keep({
        anchorId: "a",
        members: [member("a", 300), member("b", 700, 500)],
        target: 600,
      }),
    ).toEqual({ a: 100, b: 500 });
  });

  it("takes the floors, highest first, when they are more than the target", () => {
    expect(
      keep({
        anchorId: "a",
        members: [member("a", 0, 300), member("b", 0, 700)],
        target: 200,
      }),
    ).toEqual({ a: 200, b: 0 });
  });

  it("takes what Bills due before the month need last", () => {
    expect(
      keep({
        anchorId: "a",
        members: [{ ...member("a", 0, 700), early: 600 }, member("b", 0, 500)],
        target: 650,
      }),
    ).toEqual({ a: 600, b: 50 });
  });

  it("starts an overdrawn account at zero", () => {
    expect(
      keep({
        anchorId: "a",
        members: [member("a", 500), member("b", -200)],
        target: 500,
      }),
    ).toEqual({ a: 500, b: 0 });
  });
});
