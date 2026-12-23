import { describe, expect, it } from "vitest";

import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import { makeInputs } from "@/lib/reconciliation/reconciliation-result-tests/fixtures";

describe("calculateReconciliation — incomplete inputs", () => {
  it("returns no result when a cash balance is missing", () => {
    const outcome = calculateReconciliation(
      makeInputs({ accountBalances: { checking: 3000 } }),
    );
    expect(outcome.result).toBeUndefined();
  });

  it("reports which holding balances are missing", () => {
    const outcome = calculateReconciliation(
      makeInputs({ holdingBalances: { stocks: 200 } }),
    );
    expect(outcome.missingHoldingIds).toEqual(["bonds"]);
  });

  it("counts a holding with no balance entered at its estimate", () => {
    const outcome = calculateReconciliation(
      makeInputs({
        estimatedHoldingBalances: { bonds: 100 },
        holdingBalances: { stocks: 200 },
      }),
    );
    expect(outcome.missingHoldingIds).toEqual([]);
  });

  it("lists the holdings counted at their estimate", () => {
    const outcome = calculateReconciliation(
      makeInputs({
        estimatedHoldingBalances: { bonds: 100, stocks: 999 },
        holdingBalances: { stocks: 200 },
      }),
    );
    expect(outcome.estimatedHoldingIds).toEqual(["bonds"]);
  });

  it("counts an entered balance over the holding's estimate", () => {
    const entered = calculateReconciliation(
      makeInputs({ holdingBalances: { bonds: 100, stocks: 200 } }),
    );
    const withEstimate = calculateReconciliation(
      makeInputs({
        estimatedHoldingBalances: { stocks: 5000 },
        holdingBalances: { bonds: 100, stocks: 200 },
      }),
    );
    expect(withEstimate.result).toEqual(entered.result);
  });

  it("returns no result without any cash account", () => {
    const outcome = calculateReconciliation(
      makeInputs({ accountBalances: {}, accounts: [] }),
    );
    expect(outcome.result).toBeUndefined();
  });

  it("asks for holdings when the ledgers hold investment money", () => {
    const outcome = calculateReconciliation(
      makeInputs({ holdingBalances: {}, holdings: [] }),
    );
    expect(outcome.holdingsNeeded).toBe(true);
  });

  it("ignores less than a cent of investment money", () => {
    // What replaying a ledger's transactions can leave when it is all spent.
    const outcome = calculateReconciliation(
      makeInputs({
        holdingBalances: {},
        holdings: [],
        ledgers: [
          {
            cashBalance: 0,
            investmentBalance: 1.1368683772161603e-13,
            ledgerId: "ledger",
            monthlyInvestmentTarget: 0,
          },
        ],
      }),
    );
    expect(outcome.holdingsNeeded).toBe(false);
  });

  it("returns no result when the ledgers' investment money has no holdings", () => {
    const outcome = calculateReconciliation(
      makeInputs({ holdingBalances: {}, holdings: [] }),
    );
    expect(outcome.result).toBeUndefined();
  });

  it("needs no holdings when the ledgers hold no investment money", () => {
    const outcome = calculateReconciliation(
      makeInputs({
        holdingBalances: {},
        holdings: [],
        ledgers: [
          {
            cashBalance: 100,
            investmentBalance: 0,
            ledgerId: "ledger",
            monthlyInvestmentTarget: 0,
          },
        ],
      }),
    );
    expect(outcome.result).toBeDefined();
  });
});
