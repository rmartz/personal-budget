import { describe, expect, it } from "vitest";

import {
  lessAlreadyInCash,
  notInvestedAfter,
} from "@/lib/reconciliation/not-invested";

describe("lessAlreadyInCash", () => {
  it.each([
    ["leaves a buy as it is", 400, 1000, 500, [400, 500, 0]],
    ["makes a sale smaller", 200, 1000, -500, [0, -300, 200]],
    ["stops at no sale", 800, 1000, -500, [300, 0, 500]],
    ["counts only the cash there is", 200, -450, -500, [150, -450, 50]],
    ["counts nothing when cash is short", 1000, -1500, -1500, [1000, -1500, 0]],
    ["counts nothing when not behind", 0, 1000, -500, [0, -500, 0]],
  ])(
    "%s",
    (
      _name,
      behind,
      freeCash,
      ledgerTrade,
      [stillBehind, smaller, saleAlreadyInCash],
    ) => {
      expect(lessAlreadyInCash({ behind, freeCash, ledgerTrade })).toEqual({
        behind: stillBehind,
        ledgerTrade: smaller,
        saleAlreadyInCash,
      });
    },
  );
});

describe("notInvestedAfter", () => {
  const drop = {
    alreadyInvestedThisMonth: 0,
    amount: 0,
    freeCash: 2000,
    ledgerTarget: 0,
    margin: -1000,
    nearbyBills: 0,
    scheduledDeposits: 0,
  };

  it.each([
    ["is what the holdings are behind", {}, 1000],
    ["is 0 when they are ahead", { margin: 500 }, 0],
    ["is no more than the cash left", { freeCash: 600 }, 600],
    ["leaves the scheduled deposits theirs", { scheduledDeposits: 1700 }, 300],
    ["leaves the nearby Bills theirs", { nearbyBills: 1700 }, 300],
    ["leaves both theirs", { nearbyBills: 900, scheduledDeposits: 800 }, 300],
    ["is 0 when cash is short", { freeCash: -200 }, 0],
    ["leaves out what the trade buys", { amount: 700 }, 300],
    ["leaves out what was bought", { alreadyInvestedThisMonth: 400 }, 600],
  ])("%s", (_name, overrides, expected) => {
    expect(notInvestedAfter({ ...drop, ...overrides })).toBe(expected);
  });
});
