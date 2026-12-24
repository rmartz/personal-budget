import { describe, expect, it } from "vitest";

import { availableLedgerMoney } from "@/lib/ledgers/available-money";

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
