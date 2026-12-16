import { describe, expect, it } from "vitest";

import {
  closedMonthToFirebase,
  firebaseToClosedMonth,
} from "@/lib/firebase/schema/closed-months";
import { makeClosedMonth } from "@/lib/reconciliation/fixtures";

// RTDB drops what is undefined and every empty list, as a JSON trip does.
function throughRtdb(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

describe("closedMonthToFirebase", () => {
  it("reads back as the month it wrote", () => {
    const closed = makeClosedMonth();
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))),
    ).toEqual(closed);
  });

  it("reads back a month that closed without a result", () => {
    const closed = makeClosedMonth({
      outcome: {
        completeness: { isComplete: false, missingAccountIds: ["account-a"] },
        estimatedExpenseIds: [],
        holdingsNeeded: false,
        missingCardIds: [],
        missingHoldingIds: [],
        result: undefined,
      },
    });
    expect(
      firebaseToClosedMonth(throughRtdb(closedMonthToFirebase(closed))),
    ).toEqual(closed);
  });

  it("writes no undefined value, which RTDB refuses", () => {
    const written = closedMonthToFirebase(
      makeClosedMonth({ accounts: [{ id: "account-a", name: "Checking" }] }),
    );
    expect(written.accounts?.[0]).toEqual({
      id: "account-a",
      name: "Checking",
    });
  });

  it("stores the estimated flag only on an estimated bill", () => {
    expect(closedMonthToFirebase(makeClosedMonth()).expenses).toEqual([
      { amount: 1900, id: "rent", name: "Rent" },
      { amount: 95, estimated: true, id: "electric", name: "Electric" },
    ]);
  });
});

describe("firebaseToClosedMonth", () => {
  it("reads lists RTDB dropped as empty", () => {
    const stored = throughRtdb(
      closedMonthToFirebase(
        makeClosedMonth({ cards: [], expenses: [], holdings: [] }),
      ),
    );
    expect(firebaseToClosedMonth(stored).cards).toEqual([]);
  });

  it("refuses a snapshot without its outcome", () => {
    expect(() =>
      firebaseToClosedMonth({
        ...closedMonthToFirebase(makeClosedMonth()),
        outcome: undefined,
      }),
    ).toThrow();
  });
});
