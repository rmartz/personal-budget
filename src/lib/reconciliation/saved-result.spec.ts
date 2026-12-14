import { describe, expect, it } from "vitest";

import { ReconciliationAccountTier } from "@/lib/firebase/schema/reconciliation-accounts";

import { makeReconciliationResult } from "./fixtures";
import { withCashGap } from "./saved-result";

const { LongTerm, Reserve, ShortTerm } = ReconciliationAccountTier;

describe("withCashGap", () => {
  it("replaces a negative long-term target with a gap", () => {
    expect(
      withCashGap(
        makeReconciliationResult({
          cashBalances: { longTerm: 0, reserve: 0, shortTerm: 1000 },
          ledgerCash: 0,
          recommendedInvestment: 0,
          tierTargets: { longTerm: -5010, reserve: 4010, shortTerm: 2000 },
          tierTransfers: [
            { amount: 1000, from: LongTerm, to: ShortTerm },
            { amount: 4010, from: LongTerm, to: Reserve },
          ],
          unallocatedCash: -5010,
        }),
      ),
    ).toMatchObject({
      cashGap: 5010,
      tierTargets: { longTerm: 0, reserve: 4010, shortTerm: 2000 },
      tierTransfers: [],
      unallocatedCash: 0,
    });
  });

  it("counts cash missing from the ledgers' portion", () => {
    expect(
      withCashGap(
        makeReconciliationResult({
          ledgerCash: 500,
          tierTargets: { longTerm: 300, reserve: 0, shortTerm: 0 },
          unallocatedCash: -200,
        }),
      ),
    ).toMatchObject({ cashGap: 200, tierTargets: { longTerm: 500 } });
  });

  it("keeps the saved figures of a month with enough cash", () => {
    const saved = makeReconciliationResult();
    expect(withCashGap(saved)).toEqual(saved);
  });
});
