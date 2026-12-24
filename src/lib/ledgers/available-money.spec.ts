import { describe, expect, it } from "vitest";

import {
  availableLedgerMoney,
  investedPartOfFree,
} from "@/lib/ledgers/available-money";

describe("availableLedgerMoney", () => {
  it("is the unassigned money when no goal is overspent", () => {
    expect(availableLedgerMoney({ unassigned: 320.5, owed: {} })).toBe(320.5);
  });

  it("leaves out what overspent goals owe", () => {
    expect(
      availableLedgerMoney({
        unassigned: 500,
        owed: { trip: 120.25, car: 79.75 },
      }),
    ).toBe(300);
  });

  it("is negative when goals owe more than is unassigned", () => {
    expect(availableLedgerMoney({ unassigned: 50, owed: { trip: 80 } })).toBe(
      -30,
    );
  });

  it("rounds away float dust to whole cents", () => {
    expect(
      availableLedgerMoney({ unassigned: 0.3, owed: { a: 0.1, b: 0.2 } }),
    ).toBe(0);
  });
});

describe("investedPartOfFree", () => {
  it("is all of free when Budgets and Goals hold all the cash", () => {
    // The audit's ledger (#1228): $18 cash, $50 invested, Parking holds $38.
    expect(investedPartOfFree({ available: 30, investmentBalance: 50 })).toBe(
      30,
    );
  });

  it("is the invested money when free is more than it", () => {
    expect(
      investedPartOfFree({ available: 950.25, investmentBalance: 50.5 }),
    ).toBe(50.5);
  });

  it("is 0 when nothing is invested", () => {
    expect(investedPartOfFree({ available: 300, investmentBalance: 0 })).toBe(
      0,
    );
  });

  it("is 0 when invested money is below zero", () => {
    expect(investedPartOfFree({ available: 300, investmentBalance: -20 })).toBe(
      0,
    );
  });

  it("is 0 when the ledger is overallocated", () => {
    expect(investedPartOfFree({ available: -40, investmentBalance: 50 })).toBe(
      0,
    );
  });
});
