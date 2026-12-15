import { describe, expect, it } from "vitest";

import { transactionGoalLinks } from "./goal-purchase-links";

describe("transactionGoalLinks", () => {
  it("links a purchase's transaction to its goal", () => {
    const links = transactionGoalLinks([
      {
        id: "vacation",
        name: "Vacation",
        purchases: [
          { id: "p1", amount: 400, date: "2026-03-09", transactionId: "tx-2" },
        ],
      },
    ]);
    expect(links["tx-2"]).toEqual({ goalId: "vacation", goalName: "Vacation" });
  });

  it("leaves out a purchase with no ledger transaction", () => {
    const links = transactionGoalLinks([
      {
        id: "vacation",
        name: "Vacation",
        purchases: [{ id: "p1", amount: 400, date: "2026-03-09" }],
      },
    ]);
    expect(Object.keys(links)).toEqual([]);
  });

  it("links purchases from several goals", () => {
    const links = transactionGoalLinks([
      {
        id: "vacation",
        name: "Vacation",
        purchases: [
          { id: "p1", amount: 400, date: "2026-03-09", transactionId: "tx-2" },
        ],
      },
      {
        id: "laptop",
        name: "Laptop",
        purchases: [
          { id: "p2", amount: 900, date: "2026-04-01", transactionId: "tx-5" },
        ],
      },
    ]);
    expect(links["tx-5"]?.goalName).toBe("Laptop");
  });
});
