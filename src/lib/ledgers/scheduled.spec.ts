import { describe, expect, it } from "vitest";

import {
  isPosted,
  postedTransactions,
  splitScheduled,
} from "@/lib/ledgers/scheduled";

const through = "2026-12-28";

describe("isPosted", () => {
  it("counts a transaction dated on the cutoff day as posted", () => {
    expect(isPosted({ date: "2026-12-28" }, through)).toBe(true);
  });

  it("leaves a transaction dated after the cutoff day scheduled", () => {
    expect(isPosted({ date: "2027-01-01" }, through)).toBe(false);
  });
});

describe("splitScheduled", () => {
  it("splits transactions at the cutoff day, keeping their order", () => {
    const txs = [
      { date: "2027-01-01", id: "a" },
      { date: "2026-12-01", id: "b" },
      { date: "2027-01-15", id: "c" },
      { date: "2026-12-28", id: "d" },
    ];
    expect(splitScheduled(txs, through)).toEqual({
      posted: [txs[1], txs[3]],
      scheduled: [txs[0], txs[2]],
    });
  });
});

describe("postedTransactions", () => {
  it("drops the transactions dated after the cutoff day", () => {
    const txs = [
      { date: "2027-01-01", id: "a" },
      { date: "2026-12-01", id: "b" },
    ];
    expect(postedTransactions(txs, through)).toEqual([txs[1]]);
  });
});
