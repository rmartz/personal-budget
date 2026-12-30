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

  it("lists no estimate that no account holds", () => {
    expect(
      calculateReconciliation(
        makeInputs({
          billPayments: [
            rent,
            { ...estimatedRent, amount: 100, date: "2027-01-01" },
          ],
        }),
      ).estimatedExpenseIds,
    ).toEqual([]);
  });

  it("adds a held payment to Everyday's target", () => {
    // The $1,000 float and the $1,600 payment.
    expect(resultOf().tierTargets.shortTerm).toBe(2600);
  });

  it.each([true, false])(
    "takes a held payment out of its Ledger's cash, posted: %s",
    (isPosted) => {
      const ledger = {
        cashBalance: 2000,
        investmentBalance: 500,
        ledgerId: "home",
        monthlyInvestmentTarget: 200,
      };
      expect(
        resultOf({
          billPayments: [{ ...rent, isPosted }],
          ledgers: [ledger],
        }).ledgerCash,
      ).toBe(400);
    },
  );

  it("holds no less than nothing for a Ledger short of the payment", () => {
    const upcoming = {
      ...rent,
      date: "2026-12-20",
      isPosted: false,
      ledgerId: "ledger",
    };
    // The Ledger has $100 for a $1,600 payment.
    expect(resultOf({ billPayments: [upcoming] }).ledgerCash).toBe(0);
  });
});
