import { describe, expect, it } from "vitest";

import { calculateReconciliation } from "@/lib/reconciliation/reconciliation-result";
import {
  makeInputs,
  rent,
  resultOf,
} from "@/lib/reconciliation/reconciliation-result-tests/fixtures";

const estimatedRent = { ...rent, estimated: true };

describe("calculateReconciliation — Bill payments", () => {
  it("returns a result while a payment is an estimate", () => {
    expect(
      calculateReconciliation(makeInputs({ billPayments: [estimatedRent] }))
        .result,
    ).toBeDefined();
  });

  it("lists a held payment that is an estimate by its transaction", () => {
    expect(
      calculateReconciliation(makeInputs({ billPayments: [estimatedRent] }))
        .estimatedExpenseIds,
    ).toEqual(["rent_2026-12-01"]);
  });

  it("lists no estimate once the payment has its own amount", () => {
    expect(calculateReconciliation(makeInputs()).estimatedExpenseIds).toEqual(
      [],
    );
  });

  it("adds a held payment to Everyday's target", () => {
    // The $1,000 float and the $1,600 payment.
    expect(resultOf().tierTargets.shortTerm).toBe(2600);
  });

  it("doesn't take it out of its Ledger's cash again", () => {
    const ledger = {
      cashBalance: 400,
      investmentBalance: 500,
      ledgerId: rent.ledgerId,
      monthlyInvestmentTarget: 200,
    };
    expect(resultOf({ ledgers: [ledger] }).ledgerCash).toBe(400);
  });
});
