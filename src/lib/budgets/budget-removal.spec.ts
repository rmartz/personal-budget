import { describe, expect, it } from "vitest";

import { recordsNamedIn } from "@/lib/budgets/budget-removal";
import {
  makeDeposit,
  makeExpense,
} from "@/lib/goal-ledger-funding-tests/fixtures";

describe("recordsNamedIn", () => {
  it("names a budget spent from", () => {
    const named = recordsNamedIn([
      makeExpense("2026-03-10", 20, { goalId: "fuel" }),
    ]);
    expect(named.has("fuel")).toBe(true);
  });

  it("names a record a deposit is earmarked for", () => {
    const named = recordsNamedIn([
      makeDeposit("2026-03-10", 20, { goalId: "fuel" }),
    ]);
    expect(named.has("fuel")).toBe(true);
  });

  it("names nothing for plain deposits and expenses", () => {
    const named = recordsNamedIn([
      makeDeposit("2026-03-10", 100),
      makeExpense("2026-03-11", 20),
    ]);
    expect(named.size).toBe(0);
  });
});
