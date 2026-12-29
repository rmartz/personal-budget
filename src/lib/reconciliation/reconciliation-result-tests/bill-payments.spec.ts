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

  it("lists a counted payment that is an estimate by its transaction", () => {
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

  it("lists no estimate that falls outside the window", () => {
    expect(
      calculateReconciliation(
        makeInputs({
          billPayments: [{ ...estimatedRent, date: "2027-01-01" }],
        }),
      ).estimatedExpenseIds,
    ).toEqual([]);
  });

  it("adds a counted payment to Everyday's target", () => {
    // The $1,000 float and the $1,600 payment.
    expect(resultOf().tierTargets.shortTerm).toBe(2600);
  });

  it("takes an unposted counted payment out of its Ledger's cash", () => {
    const upcoming = {
      ...rent,
      date: "2026-12-20",
      isPosted: false,
      ledgerId: "ledger",
    };
    const ledger = {
      cashBalance: 2000,
      investmentBalance: 500,
      ledgerId: "ledger",
      monthlyInvestmentTarget: 200,
    };
    expect(
      resultOf({ billPayments: [upcoming], ledgers: [ledger] }).ledgerCash,
    ).toBe(400);
  });

  it.each([
    { cashBalance: 2000, isPosted: false },
    { cashBalance: 400, isPosted: true },
  ])(
    "keeps the total held while an amount is typed (posted: $isPosted)",
    ({ cashBalance, isPosted }) => {
      const ledger = {
        cashBalance,
        investmentBalance: 0,
        ledgerId: "ledger",
        monthlyInvestmentTarget: 0,
      };
      const heldWith = (edit: { amount: number; unsavedChange?: number }) => {
        const { ledgerCash, tierTargets } = resultOf({
          billPayments: [{ ...rent, isPosted, ledgerId: "ledger", ...edit }],
          ledgers: [ledger],
        });
        return { ledgerCash, shortTerm: tierTargets.shortTerm };
      };
      expect(heldWith({ amount: 1600 })).toEqual({
        ledgerCash: 400,
        shortTerm: 2600,
      });
      expect(heldWith({ amount: 1700, unsavedChange: 100 })).toEqual({
        ledgerCash: 300,
        shortTerm: 2700,
      });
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
