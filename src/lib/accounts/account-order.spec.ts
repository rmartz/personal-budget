import { describe, expect, it } from "vitest";

import {
  compareAccounts,
  compareAccountsCreated,
  parseAccounts,
} from "@/lib/accounts/account-order";
import { newRecordKey } from "@/lib/firebase/record-key";
import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

// Keys made a minute apart, so they sort by when they were made.
const EARLY = newRecordKey(Date.UTC(2026, 0, 1));
const MIDDLE = newRecordKey(Date.UTC(2026, 0, 1, 0, 1));
const LATE = newRecordKey(Date.UTC(2026, 0, 1, 0, 2));

describe("compareAccountsCreated", () => {
  it("puts the key made earlier first", () => {
    expect(compareAccountsCreated(EARLY, LATE)).toBeLessThan(0);
  });

  it("compares by code unit, so an uppercase key char sorts before lowercase", () => {
    // In the push-key alphabet "Z" (made earlier) comes before "a"; a locale
    // comparison would put "a" first.
    expect(compareAccountsCreated("Z", "a")).toBeLessThan(0);
  });

  it("puts a seeded id that isn't a push key before any push key", () => {
    // "-" sorts before letters, so a code-unit comparison alone would put the
    // new account first.
    expect(compareAccountsCreated("pursue-checking", EARLY)).toBeLessThan(0);
  });

  it("treats the same id as equal", () => {
    expect(compareAccountsCreated(MIDDLE, MIDDLE)).toBe(0);
  });
});

describe("compareAccounts", () => {
  it("lists Everyday, then Savings, then Long-term, oldest first in each", () => {
    const accounts = [
      { id: EARLY, tier: LongTerm },
      { id: LATE, tier: ShortTerm },
      { id: MIDDLE, tier: Reserve },
      { id: EARLY, tier: ShortTerm },
      { id: LATE, tier: Reserve },
    ];
    expect(accounts.toSorted(compareAccounts)).toEqual([
      { id: EARLY, tier: ShortTerm },
      { id: LATE, tier: ShortTerm },
      { id: MIDDLE, tier: Reserve },
      { id: LATE, tier: Reserve },
      { id: EARLY, tier: LongTerm },
    ]);
  });

  it("puts an older Savings account after a newer Everyday one", () => {
    expect(
      compareAccounts(
        { id: EARLY, tier: Reserve },
        { id: LATE, tier: ShortTerm },
      ),
    ).toBeGreaterThan(0);
  });
});

describe("parseAccounts", () => {
  it("returns the stored accounts in list order", () => {
    const stored = {
      [EARLY]: { name: "Brokerage cash", tier: LongTerm },
      [LATE]: { name: "Checking", tier: ShortTerm },
      [MIDDLE]: { name: "Rainy day", tier: Reserve },
    };
    expect(parseAccounts(stored).map((a) => a.name)).toEqual([
      "Checking",
      "Rainy day",
      "Brokerage cash",
    ]);
  });

  it("returns no accounts when none are stored", () => {
    expect(parseAccounts(undefined)).toEqual([]);
  });
});
